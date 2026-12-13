import 'server-only'

import pLimit from 'p-limit'

import { classifyEmail } from './classifier/classify'
import type { CategoryDefinition } from './classifier/prompt'
import { CATEGORY_IDS, type CategoryId } from './classifier/schema'
import type { AdminClient } from './db/admin'
import { loadEmailPool, type PoolEmail } from './email-pool'

/**
 * Lógica de tickets que une el clasificador con la base de datos.
 *
 * Todas las funciones reciben el cliente de administración: escribir la
 * clasificación es cosa del servidor. Quién puede lanzar cada acción
 * (solo el administrador) se comprueba antes de llamarlas.
 *
 * El clasificador se puede sustituir (opción `classifier`) para probar este
 * flujo sin llamar al LLM.
 */

type Classifier = typeof classifyEmail

type Options = { classifier?: Classifier }

/** En el plan gratuito de Gemini, más concurrencia provoca errores 503/429. */
const CLASSIFY_CONCURRENCY = 3

export type ClassifyTicketOutcome = 'classified' | 'failed' | 'skipped'

export async function loadCategories(db: AdminClient): Promise<CategoryDefinition[]> {
  const { data, error } = await db
    .from('categories')
    .select('id, name, description')
    .order('sort_order')
  if (error) throw error

  return data.map((category) => {
    if (!isCategoryId(category.id)) {
      throw new Error(`La categoría «${category.id}» de la base de datos no está en CATEGORY_IDS`)
    }
    return { ...category, id: category.id }
  })
}

function isCategoryId(value: string): value is CategoryId {
  return (CATEGORY_IDS as readonly string[]).includes(value)
}

/**
 * Clasifica un ticket pendiente o fallido y guarda el resultado.
 * Si el modelo falla, el ticket queda como «Sin clasificar» (failed) con el error.
 * El responsable lo asigna el trigger de la base de datos a partir de la categoría.
 */
export async function classifyTicket(
  db: AdminClient,
  ticketId: string,
  { classifier = classifyEmail, categories }: Options & { categories?: CategoryDefinition[] } = {},
): Promise<ClassifyTicketOutcome> {
  const { data: ticket, error } = await db
    .from('tickets')
    .select('id, subject, body, classification_state')
    .eq('id', ticketId)
    .single()
  if (error) throw error

  // Un ticket ya clasificado no se vuelve a clasificar: lo corrige el administrador.
  if (ticket.classification_state === 'classified') return 'skipped'

  const result = await classifier(ticket, categories ?? (await loadCategories(db)))

  const update = result.ok
    ? {
        classification_state: 'classified' as const,
        category_id: result.classification.category,
        model_category_id: result.classification.category,
        confidence: result.classification.confidence,
        reason: result.classification.reason,
        classification_error: null,
        classified_at: new Date().toISOString(),
        model_name: result.modelName,
        prompt_version: result.promptVersion,
      }
    : {
        classification_state: 'failed' as const,
        classification_error: result.error,
        model_name: result.modelName,
        prompt_version: result.promptVersion,
      }

  // El filtro por estado evita pisar una clasificación hecha en paralelo.
  const { error: updateError } = await db
    .from('tickets')
    .update(update)
    .eq('id', ticketId)
    .neq('classification_state', 'classified')
  if (updateError) throw updateError

  return result.ok ? 'classified' : 'failed'
}

/** Clasifica varios tickets con concurrencia limitada y devuelve el recuento. */
export async function classifyTickets(
  db: AdminClient,
  ticketIds: string[],
  options: Options = {},
): Promise<Record<ClassifyTicketOutcome, number>> {
  const categories = await loadCategories(db)
  const limit = pLimit(CLASSIFY_CONCURRENCY)
  const outcomes = await Promise.all(
    ticketIds.map((id) => limit(() => classifyTicket(db, id, { ...options, categories }))),
  )
  return {
    classified: outcomes.filter((outcome) => outcome === 'classified').length,
    failed: outcomes.filter((outcome) => outcome === 'failed').length,
    skipped: outcomes.filter((outcome) => outcome === 'skipped').length,
  }
}

export type NewTicket = {
  fromName: string
  fromEmail: string
  subject: string
  body: string
  createdBy: string
}

/**
 * Alta manual desde el panel de administración. Sigue el mismo camino que un
 * correo del pool: se guarda primero (así no se pierde aunque falle el modelo)
 * y después se clasifica.
 */
export async function createManualTicket(
  db: AdminClient,
  input: NewTicket,
  options: Options = {},
): Promise<{ id: string; number: number; outcome: ClassifyTicketOutcome }> {
  const { data, error } = await db
    .from('tickets')
    .insert({
      source: 'manual',
      from_name: input.fromName,
      from_email: input.fromEmail,
      subject: input.subject,
      body: input.body,
      created_by: input.createdBy,
    })
    .select('id, number')
    .single()
  if (error) throw error

  const outcome = await classifyTicket(db, data.id, options)
  return { id: data.id, number: data.number, outcome }
}

export type ImportSummary = {
  inPool: number
  inserted: number
  classified: number
  failed: number
}

/**
 * Importa los correos del pool. Se puede repetir sin duplicar: los correos ya
 * importados se ignoran gracias a la restricción única de source_email_id.
 * Después clasifica los que estén pendientes o fallidos, incluidos los de
 * importaciones anteriores que no se pudieron clasificar.
 */
export async function importEmailPool(
  db: AdminClient,
  options: Options & { emails?: PoolEmail[] } = {},
): Promise<ImportSummary> {
  const emails = options.emails ?? loadEmailPool()

  // Solo se insertan los correos que aún no son tickets. El upsert con
  // ignoreDuplicates sigue haciendo falta por si dos importaciones coinciden,
  // pero en Postgres gasta un número de la secuencia por cada fila aunque no la
  // inserte: sin este filtro, cada reimportación dejaría un hueco de 50 números.
  const { data: existing, error: existingError } = await db
    .from('tickets')
    .select('source_email_id')
    .in(
      'source_email_id',
      emails.map((email) => email.id),
    )
  if (existingError) throw existingError
  const imported = new Set(existing.map((ticket) => ticket.source_email_id))
  const newEmails = emails.filter((email) => !imported.has(email.id))

  let insertedCount = 0
  if (newEmails.length > 0) {
    const { data: inserted, error } = await db
      .from('tickets')
      .upsert(
        newEmails.map((email) => ({
          source: 'email' as const,
          source_email_id: email.id,
          from_name: email.from_name,
          from_email: email.from_email,
          subject: email.subject,
          body: email.body,
          received_at: email.received_at,
        })),
        { onConflict: 'source_email_id', ignoreDuplicates: true },
      )
      .select('id')
    if (error) throw error
    insertedCount = inserted.length
  }

  const pendingIds = await findUnclassifiedTicketIds(db, {
    sourceEmailIds: emails.map((email) => email.id),
  })
  const counts = await classifyTickets(db, pendingIds, options)

  return {
    inPool: emails.length,
    inserted: insertedCount,
    classified: counts.classified,
    failed: counts.failed,
  }
}

/** Reintenta todos los tickets que siguen sin clasificar. */
export async function retryUnclassifiedTickets(db: AdminClient, options: Options = {}) {
  const ids = await findUnclassifiedTicketIds(db)
  return classifyTickets(db, ids, options)
}

async function findUnclassifiedTicketIds(
  db: AdminClient,
  { sourceEmailIds }: { sourceEmailIds?: string[] } = {},
): Promise<string[]> {
  let query = db
    .from('tickets')
    .select('id')
    .in('classification_state', ['pending', 'failed'])
    .order('received_at')
  if (sourceEmailIds) query = query.in('source_email_id', sourceEmailIds)

  const { data, error } = await query
  if (error) throw error
  return data.map((ticket) => ticket.id)
}
