/**
 * Mide el acierto del clasificador contra el etiquetado manual de eval/gold.json.
 *
 *   npm run eval                          → los 50 correos
 *   npm run eval -- MAIL-017 MAIL-041     → solo esos
 *
 * No escribe nada en la base de datos: solo lee las categorías. Guarda el
 * resultado en eval/results/<versión del prompt>.json para comparar versiones.
 */
import { createClient } from '@supabase/supabase-js'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import pLimit from 'p-limit'

import { classifyEmail } from '../lib/classifier/classify'
import { PROMPT_VERSION, type CategoryDefinition } from '../lib/classifier/prompt'
import { CATEGORY_IDS, LOW_CONFIDENCE_THRESHOLD, type CategoryId } from '../lib/classifier/schema'
import type { Database } from '../lib/db/types'

// En el plan gratuito de Gemini, más concurrencia provoca errores 503/429.
const CONCURRENCY = 3

type Email = { id: string; subject: string; body: string }
type GoldLabel = {
  id: string
  category: CategoryId
  ambiguous: boolean
  alternative?: CategoryId
  note: string
}

type Outcome = {
  id: string
  expected: CategoryId
  alternative?: CategoryId
  ambiguous: boolean
  predicted?: CategoryId
  confidence?: number
  reason?: string
  error?: string
  modelName: string
  latencyMs: number
  verdict: 'correct' | 'alternative' | 'wrong' | 'failed'
}

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Falta la variable de entorno ${name} (revisa .env.local)`)
  return value
}

async function loadCategories(): Promise<CategoryDefinition[]> {
  const supabase = createClient<Database>(
    requireEnv('NEXT_PUBLIC_SUPABASE_URL'),
    requireEnv('SUPABASE_SERVICE_ROLE_KEY'),
    { auth: { persistSession: false } },
  )
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, description')
    .order('sort_order')
  if (error) throw error
  return data.map((category) => {
    if (!CATEGORY_IDS.includes(category.id as CategoryId)) {
      throw new Error(`La categoría «${category.id}» de la base de datos no está en CATEGORY_IDS`)
    }
    return { ...category, id: category.id as CategoryId }
  })
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T
}

const pct = (part: number, total: number) =>
  total === 0 ? '—' : `${((part / total) * 100).toFixed(0)} %`
const avg = (values: number[]) =>
  values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length

async function main() {
  const onlyIds = process.argv.slice(2)
  const emails = readJson<Email[]>('data/emails.json')
  const gold = new Map(
    readJson<{ labels: GoldLabel[] }>('eval/gold.json').labels.map((label) => [label.id, label]),
  )
  const selected =
    onlyIds.length > 0 ? emails.filter((email) => onlyIds.includes(email.id)) : emails
  const categories = await loadCategories()

  console.log(
    `Evaluando ${selected.length} correo(s) · prompt ${PROMPT_VERSION} · concurrencia ${CONCURRENCY}\n`,
  )

  const limit = pLimit(CONCURRENCY)
  const outcomes = await Promise.all(
    selected.map((email) =>
      limit(async (): Promise<Outcome> => {
        const label = gold.get(email.id)
        if (!label) throw new Error(`${email.id} no tiene etiqueta en eval/gold.json`)

        const started = Date.now()
        const result = await classifyEmail(email, categories)
        const base = {
          id: email.id,
          expected: label.category,
          alternative: label.alternative,
          ambiguous: label.ambiguous,
          modelName: result.modelName,
          latencyMs: Date.now() - started,
        }

        if (!result.ok) {
          process.stdout.write('x')
          return { ...base, error: result.error, verdict: 'failed' }
        }

        const { category, confidence, reason } = result.classification
        const verdict =
          category === label.category
            ? 'correct'
            : category === label.alternative
              ? 'alternative'
              : 'wrong'
        process.stdout.write(verdict === 'correct' ? '.' : verdict === 'alternative' ? '~' : 'F')
        return { ...base, predicted: category, confidence, reason, verdict }
      }),
    ),
  )

  printReport(outcomes)
  saveReport(outcomes)
}

function printReport(outcomes: Outcome[]) {
  const classified = outcomes.filter((o) => o.verdict !== 'failed')
  const correct = outcomes.filter((o) => o.verdict === 'correct')
  const alternative = outcomes.filter((o) => o.verdict === 'alternative')
  const wrong = outcomes.filter((o) => o.verdict === 'wrong')
  const failed = outcomes.filter((o) => o.verdict === 'failed')
  const low = classified.filter((o) => (o.confidence ?? 1) < LOW_CONFIDENCE_THRESHOLD)

  console.log('\n\n=== Resumen ===')
  console.log(
    `Aciertos:              ${correct.length}/${outcomes.length} (${pct(correct.length, outcomes.length)})`,
  )
  console.log(
    `Alternativa razonable: ${alternative.length}  (eligió la otra opción de un caso dudoso)`,
  )
  console.log(`Fallos:                ${wrong.length}`)
  console.log(`Sin clasificar:        ${failed.length}`)
  console.log(`Acierto sobre clasificados: ${pct(correct.length, classified.length)}`)
  console.log(
    `Confianza media: aciertos ${avg(correct.map((o) => o.confidence ?? 0)).toFixed(2)} · ` +
      `errores ${avg([...alternative, ...wrong].map((o) => o.confidence ?? 0)).toFixed(2)}`,
  )
  console.log(`Baja confianza (< ${LOW_CONFIDENCE_THRESHOLD}): ${low.length}`)
  const latencies = outcomes.map((o) => o.latencyMs).sort((a, b) => a - b)
  console.log(
    `Latencia: media ${(avg(latencies) / 1000).toFixed(1)} s · máx ${((latencies.at(-1) ?? 0) / 1000).toFixed(1)} s`,
  )
  const models = new Map<string, number>()
  classified.forEach((o) => models.set(o.modelName, (models.get(o.modelName) ?? 0) + 1))
  console.log(`Modelos: ${[...models].map(([name, count]) => `${name} ×${count}`).join(' · ')}`)

  console.log('\n=== Matriz de confusión (filas: esperado · columnas: modelo) ===')
  const header = ['', ...CATEGORY_IDS, 'sin clasif.']
  console.log(header.map((cell) => cell.padEnd(12)).join(''))
  for (const expected of CATEGORY_IDS) {
    const row = outcomes.filter((o) => o.expected === expected)
    const cells = CATEGORY_IDS.map((predicted) =>
      String(row.filter((o) => o.predicted === predicted).length),
    )
    cells.push(String(row.filter((o) => o.verdict === 'failed').length))
    console.log([expected, ...cells].map((cell) => cell.padEnd(12)).join(''))
  }

  const notCorrect = outcomes.filter((o) => o.verdict !== 'correct')
  if (notCorrect.length > 0) {
    console.log('\n=== Detalle de lo que no ha acertado ===')
    for (const o of notCorrect) {
      const tag = {
        alternative: '~ ALTERNATIVA',
        wrong: 'F FALLO',
        failed: 'x SIN CLASIFICAR',
        correct: '',
      }[o.verdict]
      console.log(`\n${o.id}  ${tag}${o.ambiguous ? ' (caso dudoso)' : ''}`)
      console.log(
        `  esperado: ${o.expected}${o.alternative ? ` (alternativa: ${o.alternative})` : ''}`,
      )
      if (o.predicted)
        console.log(`  modelo:   ${o.predicted} ${o.confidence?.toFixed(2)} · ${o.reason}`)
      if (o.error) console.log(`  error:    ${o.error}`)
    }
  }
}

function saveReport(outcomes: Outcome[]) {
  mkdirSync('eval/results', { recursive: true })
  const path = `eval/results/${PROMPT_VERSION}.json`
  const sorted = [...outcomes].sort((a, b) => a.id.localeCompare(b.id))
  writeFileSync(
    path,
    JSON.stringify(
      { promptVersion: PROMPT_VERSION, runAt: new Date().toISOString(), outcomes: sorted },
      null,
      2,
    ) + '\n',
  )
  console.log(`\nResultado guardado en ${path}`)
}

main().catch((error: unknown) => {
  console.error('\nError en la evaluación:', error instanceof Error ? error.message : error)
  process.exit(1)
})
