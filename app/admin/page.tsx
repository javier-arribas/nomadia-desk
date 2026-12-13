import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'

import { ActionButton } from '@/components/action-button'
import { AppHeader, PageSkeleton } from '@/components/app-header'
import {
  CATEGORY_TONES,
  CategoryBadge,
  ConfidenceBadge,
  STATUS_DOT,
  StatusBadge,
} from '@/components/badges'
import { SplitFlap } from '@/components/split-flap'
import { buttonPrimary } from '@/components/ui'
import { requireAdmin } from '@/lib/auth'
import { formatDate, STATUS_LABELS, STATUSES, UNCLASSIFIED_FILTER } from '@/lib/labels'
import {
  listTickets,
  loadDirectory,
  loadSummary,
  type Directory,
  type TicketFilters as Filters,
  type TicketListItem,
  type TicketSummary,
} from '@/lib/ticket-queries'

import { importEmails, retryAllUnclassified } from './actions'
import { TicketFilters } from './ticket-filters'

export const metadata: Metadata = { title: 'Torre de control · Nomadia' }

// Importar y reintentar llaman al modelo para cada ticket: pueden tardar.
export const maxDuration = 300

// Lo que depende de la sesión va dentro de Suspense (Cache Components):
// el esqueleto se sirve al instante y el contenido del usuario llega después.
export default function AdminPage({ searchParams }: PageProps<'/admin'>) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminContent searchParams={searchParams} />
    </Suspense>
  )
}

function firstValue(value: string | string[] | undefined): string | undefined {
  const first = Array.isArray(value) ? value[0] : value
  return first || undefined
}

async function AdminContent({ searchParams }: Pick<PageProps<'/admin'>, 'searchParams'>) {
  const user = await requireAdmin()
  const params = await searchParams
  const filters: Filters = {
    estado: firstValue(params.estado),
    categoria: firstValue(params.categoria),
    responsable: firstValue(params.responsable),
    revisar: firstValue(params.revisar) === '1',
  }

  const [directory, summary, tickets] = await Promise.all([
    loadDirectory(),
    loadSummary(),
    listTickets(filters),
  ])

  const owners = ownersOf(directory).map((owner) => ({ value: owner.id, label: owner.name }))

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-8 sm:px-6">
        <div className="flex animate-rise flex-wrap items-end justify-between gap-6">
          <div className="space-y-2">
            <p className="font-mono text-xs tracking-[0.2em] text-brand-700 uppercase">
              Torre de control
            </p>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Todos los tickets, en un vistazo
            </h1>
            <p className="max-w-xl text-brand-900/65">
              Clasificados por el modelo y asignados a cada responsable. Corrige, reintenta o crea
              tickets nuevos.
            </p>
          </div>
          <div className="flex flex-wrap items-start gap-2">
            <ActionButton
              action={importEmails}
              label="Importar correos"
              pendingLabel="Importando y clasificando…"
            />
            <ActionButton
              action={retryAllUnclassified}
              label="Reintentar sin clasificar"
              pendingLabel="Reintentando…"
            />
            <Link href="/admin/nuevo" className={buttonPrimary}>
              <span aria-hidden>＋</span> Nuevo ticket
            </Link>
          </div>
        </div>

        <Summary summary={summary} directory={directory} />

        <section aria-labelledby="ticket-list" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="ticket-list" className="text-xl font-semibold tracking-tight">
              Tickets{' '}
              <span className="font-mono text-base font-normal text-brand-900/50">
                {tickets.length}
              </span>
            </h2>
            <TicketFilters
              categories={directory.categories.map((c) => ({ value: c.id, label: c.name }))}
              owners={owners}
              current={filters}
            />
          </div>
          {filters.revisar && (
            <p className="text-sm text-amber-800">
              Mostrando solo los tickets con confianza baja.{' '}
              <Link href="/admin" className="font-medium underline underline-offset-4">
                Ver todos
              </Link>
            </p>
          )}
          <TicketTable tickets={tickets} directory={directory} />
        </section>
      </main>
    </>
  )
}

/** Responsables en el orden de sus categorías. */
function ownersOf(directory: Directory) {
  return directory.categories.flatMap((category) =>
    category.ownerId
      ? [
          {
            id: category.ownerId,
            categoryId: category.id,
            name: directory.people.get(category.ownerId) ?? 'Sin nombre',
            area: category.name,
          },
        ]
      : [],
  )
}

function Summary({ summary, directory }: { summary: TicketSummary; directory: Directory }) {
  const cards = [
    { label: 'Total', value: summary.total, href: '/admin', dot: 'bg-brand-600' },
    ...STATUSES.map((status) => ({
      label: STATUS_LABELS[status],
      value: summary.byStatus[status],
      href: `/admin?estado=${status}`,
      dot: STATUS_DOT[status],
    })),
    {
      label: 'Sin clasificar',
      value: summary.unclassified,
      href: `/admin?estado=${UNCLASSIFIED_FILTER}`,
      dot: 'bg-red-500',
    },
  ]
  const unassigned = summary.byOwner.get(null)

  return (
    <section aria-labelledby="summary" className="space-y-4">
      <h2 id="summary" className="sr-only">
        Resumen
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {cards.map((card, i) => (
          <li key={card.label} className="animate-rise" style={{ animationDelay: `${i * 50}ms` }}>
            <Link
              href={card.href}
              className="group block rounded-2xl p-4 glass transition hover:-translate-y-0.5 hover:bg-white/70"
            >
              <span className="flex items-center gap-2 text-xs font-medium text-brand-900/60">
                <span className={`size-1.5 rounded-full ${card.dot}`} aria-hidden />
                {card.label}
              </span>
              <span className="mt-2 block text-3xl font-semibold tracking-tight tabular-nums">
                {card.value}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {summary.lowConfidence > 0 && (
        <Link
          href="/admin?revisar=1"
          className="flex w-fit items-center gap-3 rounded-full py-1.5 pr-4 pl-1.5 text-sm glass transition hover:bg-white/75"
        >
          <span className="rounded-full bg-amber-400/90 px-2.5 py-0.5 text-xs font-semibold text-amber-950">
            {summary.lowConfidence}
          </span>
          <span>
            {summary.lowConfidence === 1
              ? 'ticket con confianza baja: conviene revisar su categoría'
              : 'tickets con confianza baja: conviene revisar su categoría'}
          </span>
          <span aria-hidden className="text-brand-700">
            →
          </span>
        </Link>
      )}

      {/* Reparto por responsable, como un panel de salidas. */}
      <div className="overflow-x-auto rounded-3xl p-5 text-white glass-dark sm:p-6">
        <div className="mb-4 flex items-center justify-between font-mono text-xs tracking-[0.2em] text-white/55 uppercase">
          <span className="flex items-center gap-2">
            <span className="size-1.5 animate-pulse rounded-full bg-sunset-400" aria-hidden />
            Salidas por responsable
          </span>
          <span>{summary.total} tickets</span>
        </div>
        <table className="w-full border-separate border-spacing-y-2 text-left">
          <caption className="sr-only">Tickets por responsable y estado</caption>
          <thead>
            <tr className="font-mono text-[0.65rem] tracking-[0.18em] text-white/45 uppercase">
              <th scope="col" className="pb-1 font-normal">
                Responsable
              </th>
              {STATUSES.map((status) => (
                <th key={status} scope="col" className="pb-1 text-right font-normal">
                  {STATUS_LABELS[status]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ownersOf(directory).map((owner, i) => {
              const counts = summary.byOwner.get(owner.id)
              const tone = CATEGORY_TONES[owner.categoryId]
              return (
                <tr key={owner.id}>
                  <th scope="row" className="pr-4 text-left font-normal">
                    <Link
                      href={`/admin?responsable=${owner.id}`}
                      className="group inline-flex items-center gap-3 rounded-lg"
                    >
                      <span
                        className={`h-8 w-1 rounded-full bg-gradient-to-b ${tone?.bar ?? ''}`}
                        aria-hidden
                      />
                      <span className="leading-tight">
                        <SplitFlap value={owner.name} length={13} size="sm" delay={i * 150} />
                        <span className="mt-1 block text-xs text-white/50 group-hover:text-white/80">
                          {owner.area} →
                        </span>
                      </span>
                    </Link>
                  </th>
                  {STATUSES.map((status) => (
                    <td key={status} className="text-right">
                      <SplitFlap
                        value={String(counts?.[status] ?? 0)}
                        length={2}
                        size="md"
                        tone={(counts?.[status] ?? 0) > 0 ? 'accent' : 'muted'}
                        delay={i * 150 + 200}
                      />
                    </td>
                  ))}
                </tr>
              )
            })}
            {unassigned && (
              <tr>
                <th scope="row" className="pr-4 text-left font-normal text-white/60">
                  Sin asignar (sin clasificar)
                </th>
                {STATUSES.map((status) => (
                  <td key={status} className="text-right">
                    <SplitFlap
                      value={String(unassigned[status])}
                      length={2}
                      size="md"
                      tone="muted"
                    />
                  </td>
                ))}
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function TicketTable({ tickets, directory }: { tickets: TicketListItem[]; directory: Directory }) {
  if (tickets.length === 0) {
    return (
      <p className="rounded-3xl p-10 text-center text-sm text-brand-900/60 glass">
        No hay tickets con estos filtros.
      </p>
    )
  }

  const categoryNames = new Map(directory.categories.map((c) => [c.id, c.name]))
  const columns = ['Ticket', 'Recibido', 'Categoría', 'Estado', 'Responsable', 'Confianza']

  return (
    <div className="overflow-x-auto rounded-3xl glass-solid">
      <table className="w-full text-sm">
        <caption className="sr-only">Lista de tickets</caption>
        <thead className="text-left font-mono text-[0.68rem] tracking-[0.14em] text-brand-900/50 uppercase">
          <tr className="border-b border-brand-900/[0.07]">
            {columns.map((column) => (
              <th key={column} scope="col" className="px-4 pt-4 pb-3 font-medium">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-brand-900/[0.06]">
          {tickets.map((ticket) => (
            <tr key={ticket.id} className="align-top transition hover:bg-brand-50/60">
              <td className="max-w-md px-4 py-3">
                <Link href={`/tickets/${ticket.number}`} className="group block">
                  <span className="mr-2 font-mono text-xs text-brand-700/70 tabular-nums">
                    #{String(ticket.number).padStart(3, '0')}
                  </span>
                  <span className="font-medium group-hover:text-brand-700">{ticket.subject}</span>
                  <span className="mt-0.5 block truncate text-xs text-brand-900/50">
                    {ticket.from_name} · {ticket.from_email}
                  </span>
                </Link>
              </td>
              <td className="px-4 py-3 font-mono text-xs whitespace-nowrap text-brand-900/60">
                {formatDate(ticket.received_at)}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                <CategoryBadge
                  categoryId={ticket.category_id}
                  name={ticket.category_id ? categoryNames.get(ticket.category_id) : undefined}
                  state={ticket.classification_state}
                />
                {ticket.model_category_id && ticket.model_category_id !== ticket.category_id && (
                  <span className="mt-1 block text-xs text-brand-900/50">Corregida a mano</span>
                )}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                <StatusBadge status={ticket.status} />
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                {ticket.owner_id ? (
                  (directory.people.get(ticket.owner_id) ?? '—')
                ) : (
                  <span className="text-brand-900/40">Sin asignar</span>
                )}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                <ConfidenceBadge confidence={ticket.confidence} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
