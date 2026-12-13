import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'

import { ActionButton } from '@/components/action-button'
import { AppHeader, PageSkeleton } from '@/components/app-header'
import { CategoryBadge, ConfidenceBadge, StatusBadge } from '@/components/badges'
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

export const metadata: Metadata = { title: 'Administración · Nomadia' }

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
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold">Administración</h1>
            <p className="mt-1 text-sm text-neutral-500">
              Todos los tickets, clasificados por el modelo y asignados a cada responsable.
            </p>
          </div>
          <div className="flex flex-wrap items-start gap-3">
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
            <Link
              href="/admin/nuevo"
              className="rounded-lg bg-brand-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-800"
            >
              Nuevo ticket
            </Link>
          </div>
        </div>

        <Summary summary={summary} directory={directory} />

        <section aria-labelledby="ticket-list" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="ticket-list" className="text-base font-semibold">
              Tickets <span className="font-normal text-neutral-500">({tickets.length})</span>
            </h2>
            <TicketFilters
              categories={directory.categories.map((c) => ({ value: c.id, label: c.name }))}
              owners={owners}
              current={filters}
            />
          </div>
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
            name: directory.people.get(category.ownerId) ?? 'Sin nombre',
            area: category.name,
          },
        ]
      : [],
  )
}

function Summary({ summary, directory }: { summary: TicketSummary; directory: Directory }) {
  const cards = [
    { label: 'Total', value: summary.total, href: '/admin' },
    ...STATUSES.map((status) => ({
      label: STATUS_LABELS[status],
      value: summary.byStatus[status],
      href: `/admin?estado=${status}`,
    })),
    {
      label: 'Sin clasificar',
      value: summary.unclassified,
      href: `/admin?estado=${UNCLASSIFIED_FILTER}`,
    },
  ]
  const unassigned = summary.byOwner.get(null)

  return (
    <section aria-labelledby="summary" className="space-y-4">
      <h2 id="summary" className="sr-only">
        Resumen
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {cards.map((card) => (
          <li key={card.label}>
            <Link
              href={card.href}
              className="block rounded-lg border border-neutral-200 bg-white p-3 hover:border-neutral-400"
            >
              <span className="block text-xs text-neutral-500">{card.label}</span>
              <span className="text-2xl font-semibold tabular-nums">{card.value}</span>
            </Link>
          </li>
        ))}
      </ul>
      {summary.lowConfidence > 0 && (
        <p className="text-sm text-amber-800">
          {summary.lowConfidence === 1
            ? '1 ticket con confianza baja: conviene revisar su categoría.'
            : `${summary.lowConfidence} tickets con confianza baja: conviene revisar su categoría.`}
        </p>
      )}

      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <caption className="sr-only">Tickets por responsable y estado</caption>
          <thead className="bg-neutral-50 text-left text-xs text-neutral-500">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">
                Responsable
              </th>
              {STATUSES.map((status) => (
                <th key={status} scope="col" className="px-3 py-2 text-right font-medium">
                  {STATUS_LABELS[status]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {ownersOf(directory).map((owner) => {
              const counts = summary.byOwner.get(owner.id)
              return (
                <tr key={owner.id}>
                  <th scope="row" className="px-3 py-2 text-left font-normal">
                    <Link
                      href={`/admin?responsable=${owner.id}`}
                      className="font-medium hover:underline"
                    >
                      {owner.name}
                    </Link>
                    <span className="ml-2 text-neutral-500">{owner.area}</span>
                  </th>
                  {STATUSES.map((status) => (
                    <td key={status} className="px-3 py-2 text-right tabular-nums">
                      {counts?.[status] ?? 0}
                    </td>
                  ))}
                </tr>
              )
            })}
            {unassigned && (
              <tr>
                <th scope="row" className="px-3 py-2 text-left font-normal text-neutral-500">
                  Sin asignar (sin clasificar)
                </th>
                {STATUSES.map((status) => (
                  <td key={status} className="px-3 py-2 text-right tabular-nums">
                    {unassigned[status]}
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
      <p className="rounded-lg border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
        No hay tickets con estos filtros.
      </p>
    )
  }

  const categoryNames = new Map(directory.categories.map((c) => [c.id, c.name]))
  const columns = ['Ticket', 'Recibido', 'Categoría', 'Estado', 'Responsable', 'Confianza']

  return (
    <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
      <table className="w-full text-sm">
        <caption className="sr-only">Lista de tickets</caption>
        <thead className="bg-neutral-50 text-left text-xs text-neutral-500">
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className="px-3 py-2 font-medium">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-100">
          {tickets.map((ticket) => (
            <tr key={ticket.id} className="align-top hover:bg-neutral-50">
              <td className="px-3 py-2">
                <Link href={`/tickets/${ticket.number}`} className="font-medium hover:underline">
                  <span className="mr-1.5 text-neutral-400 tabular-nums">#{ticket.number}</span>
                  {ticket.subject}
                </Link>
                <span className="block text-xs text-neutral-500">
                  {ticket.from_name} · {ticket.from_email}
                </span>
              </td>
              <td className="px-3 py-2 whitespace-nowrap text-neutral-600">
                {formatDate(ticket.received_at)}
              </td>
              <td className="px-3 py-2 whitespace-nowrap">
                <CategoryBadge
                  categoryId={ticket.category_id}
                  name={ticket.category_id ? categoryNames.get(ticket.category_id) : undefined}
                  state={ticket.classification_state}
                />
                {ticket.model_category_id && ticket.model_category_id !== ticket.category_id && (
                  <span className="mt-1 block text-xs text-neutral-500">Corregida a mano</span>
                )}
              </td>
              <td className="px-3 py-2 whitespace-nowrap">
                <StatusBadge status={ticket.status} />
              </td>
              <td className="px-3 py-2 whitespace-nowrap">
                {ticket.owner_id ? (
                  (directory.people.get(ticket.owner_id) ?? '—')
                ) : (
                  <span className="text-neutral-400">Sin asignar</span>
                )}
              </td>
              <td className="px-3 py-2 whitespace-nowrap">
                <ConfidenceBadge confidence={ticket.confidence} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
