import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'

import { AppHeader, PageSkeleton } from '@/components/app-header'
import { CATEGORY_TONES, ConfidenceBadge } from '@/components/badges'
import { SplitFlap } from '@/components/split-flap'
import { computeAccuracy, type AccuracyReport } from '@/lib/accuracy'
import { requireAdmin } from '@/lib/auth'
import { loadClassifiedForAccuracy, loadDirectory } from '@/lib/ticket-queries'

export const metadata: Metadata = { title: 'Aciertos del modelo · Nomadia' }

export default function AccuracyPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AccuracyContent />
    </Suspense>
  )
}

const percent = new Intl.NumberFormat('es-ES', { style: 'percent', maximumFractionDigits: 1 })

async function AccuracyContent() {
  const user = await requireAdmin()
  const [tickets, directory] = await Promise.all([loadClassifiedForAccuracy(), loadDirectory()])
  const categories = directory.categories
  const report = computeAccuracy(
    tickets,
    categories.map((category) => category.id),
  )
  const nameOf = (id: string | null) =>
    categories.find((category) => category.id === id)?.name ?? id ?? '—'
  // Sin el espacio duro que pone Intl antes del %: en el panel dejaría una casilla vacía.
  const accuracyText =
    report.accuracy === null ? '—' : percent.format(report.accuracy).replace(/\s/g, '')

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-8 sm:px-6">
        <div className="animate-rise space-y-2">
          <p className="font-mono text-xs font-semibold tracking-[0.25em] text-brand-700/70 uppercase">
            Torre de control · Precisión del modelo
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-brand-950">
            ¿Cuánto acierta el modelo?
          </h1>
          <p className="max-w-2xl text-sm text-brand-900/65">
            Cada ticket guarda la categoría que propuso el modelo, y esa no se puede modificar. Si
            el administrador la corrige, cuenta como un fallo. Aquí se comparan las dos.
          </p>
        </div>

        <section aria-label="Resumen" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col justify-between gap-4 rounded-3xl p-5 text-white glass-dark sm:col-span-2 lg:col-span-1">
            <p className="font-mono text-[0.7rem] tracking-[0.2em] text-white/55 uppercase">
              Acierto
            </p>
            <SplitFlap value={accuracyText} length={5} size="lg" tone="accent" />
            <p className="text-xs text-white/55">
              {report.classified - report.corrected} de {report.classified} sin corregir
            </p>
          </div>
          <Stat label="Clasificados por el modelo" value={report.classified} />
          <Stat
            label="Corregidos por el administrador"
            value={report.corrected}
            tone={report.corrected > 0 ? 'warn' : undefined}
          />
          <Stat
            label="Corregidos que ya estaban en «Revisar»"
            value={
              report.corrected === 0 ? '—' : `${report.correctedFlagged} / ${report.corrected}`
            }
            hint={`${report.flagged} ${report.flagged === 1 ? 'ticket marcado' : 'tickets marcados'} con confianza baja en total`}
          />
        </section>

        <section aria-labelledby="matrix-title" className="overflow-hidden rounded-3xl glass-solid">
          <header className="border-b border-brand-900/10 px-6 py-4">
            <h2 id="matrix-title" className="font-semibold text-brand-950">
              Matriz de confusión
            </h2>
            <p className="text-sm text-brand-900/60">
              Filas: lo que propuso el modelo. Columnas: la categoría final. Lo que queda fuera de
              la diagonal son correcciones.
            </p>
          </header>
          <div className="overflow-x-auto">
            <Matrix report={report} categories={categories} />
          </div>
        </section>

        <section aria-labelledby="corrected-title" className="rounded-3xl p-6 glass">
          <h2 id="corrected-title" className="font-semibold text-brand-950">
            Tickets corregidos
          </h2>
          {report.correctedTickets.length === 0 ? (
            <p className="mt-2 text-sm text-brand-900/60">
              El administrador no ha corregido ninguna clasificación. Para corregir una, abre el
              ticket y cambia su categoría: aparecerá aquí.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-brand-900/10">
              {report.correctedTickets.map((ticket) => (
                <li key={ticket.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                  <Link
                    href={`/tickets/${ticket.number}`}
                    className="min-w-0 flex-1 font-medium text-brand-950 hover:text-brand-700"
                  >
                    <span className="mr-2 font-mono text-xs text-brand-900/45">
                      #{String(ticket.number).padStart(3, '0')}
                    </span>
                    {ticket.subject}
                  </Link>
                  <span className="text-sm text-brand-900/70">
                    <span className="line-through decoration-red-400/70">
                      {nameOf(ticket.model_category_id)}
                    </span>
                    <span className="mx-2 text-brand-500" aria-label="corregido a">
                      →
                    </span>
                    <span className="font-medium text-brand-950">{nameOf(ticket.category_id)}</span>
                  </span>
                  <ConfidenceBadge confidence={ticket.confidence} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  )
}

function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string
  value: number | string
  hint?: string
  tone?: 'warn'
}) {
  return (
    <div className="flex flex-col justify-between gap-3 rounded-3xl p-5 glass">
      <p className="text-xs font-medium text-brand-900/60">{label}</p>
      <p
        className={`text-3xl font-semibold tabular-nums ${tone === 'warn' ? 'text-amber-600' : 'text-brand-950'}`}
      >
        {value}
      </p>
      {hint && <p className="text-xs text-brand-900/50">{hint}</p>}
    </div>
  )
}

function Matrix({
  report,
  categories,
}: {
  report: AccuracyReport
  categories: { id: string; name: string }[]
}) {
  return (
    <table className="w-full min-w-[44rem] text-sm">
      <caption className="sr-only">
        Número de tickets según la categoría propuesta por el modelo (filas) y la categoría final
        (columnas)
      </caption>
      <thead>
        <tr className="text-left font-mono text-[0.65rem] tracking-[0.15em] text-brand-900/50 uppercase">
          <th scope="col" className="px-6 py-3 font-normal">
            Modelo ↓ · Final →
          </th>
          {categories.map((category) => (
            <th key={category.id} scope="col" className="px-3 py-3 text-center font-normal">
              {category.name}
            </th>
          ))}
          <th scope="col" className="px-6 py-3 text-right font-normal">
            Acierto
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-brand-900/10">
        {categories.map((row) => {
          const stats = report.byModelCategory.get(row.id)
          return (
            <tr key={row.id}>
              <th scope="row" className="px-6 py-3 text-left font-medium text-brand-950">
                <span className="flex items-center gap-2">
                  <span
                    className={`size-2 rounded-full ${CATEGORY_TONES[row.id]?.dot ?? 'bg-brand-400'}`}
                    aria-hidden
                  />
                  {row.name}
                </span>
              </th>
              {categories.map((column) => {
                const count = report.matrix.get(row.id)?.get(column.id) ?? 0
                const diagonal = row.id === column.id
                return (
                  <td key={column.id} className="px-3 py-2 text-center">
                    <span
                      className={`inline-grid min-w-10 place-items-center rounded-lg px-2 py-1.5 font-mono tabular-nums ${
                        diagonal
                          ? 'bg-brand-500/15 font-semibold text-brand-900'
                          : count > 0
                            ? 'bg-amber-100 font-semibold text-amber-800 ring-1 ring-amber-300'
                            : 'text-brand-900/25'
                      }`}
                    >
                      {count}
                    </span>
                  </td>
                )
              })}
              <td className="px-6 py-3 text-right font-mono text-brand-900/80 tabular-nums">
                {stats && stats.proposed > 0 ? percent.format(stats.kept / stats.proposed) : '—'}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
