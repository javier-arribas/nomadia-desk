import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'

import { retryTicket } from '@/app/admin/actions'
import { ActionButton } from '@/components/action-button'
import { AppHeader, PageSkeleton } from '@/components/app-header'
import { CategoryBadge, ConfidenceBadge, StatusBadge } from '@/components/badges'
import { homePathFor, requireUser } from '@/lib/auth'
import { EVENT_LABELS, formatDate, isStatus, STATUS_LABELS } from '@/lib/labels'
import { getTicketByNumber, loadDirectory, type Directory } from '@/lib/ticket-queries'

import { CategoryForm } from './category-form'
import { StatusForm } from './status-form'

export const metadata: Metadata = { title: 'Ticket · Nomadia' }

// Reintentar la clasificación llama al modelo.
export const maxDuration = 60

export default function TicketPage({ params }: PageProps<'/tickets/[number]'>) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TicketContent params={params} />
    </Suspense>
  )
}

async function TicketContent({ params }: Pick<PageProps<'/tickets/[number]'>, 'params'>) {
  const user = await requireUser()
  const { number } = await params
  const ticketNumber = Number(number)
  if (!Number.isInteger(ticketNumber) || ticketNumber < 1) notFound()

  // RLS: si el ticket es de otro responsable, la consulta no lo devuelve y se ve un 404.
  const [result, directory] = await Promise.all([getTicketByNumber(ticketNumber), loadDirectory()])
  if (!result) notFound()

  const { ticket, events } = result
  const isAdmin = user.role === 'admin'
  const categoryName = (id: string | null) =>
    directory.categories.find((category) => category.id === id)?.name ?? id ?? '—'
  const wasCorrected = ticket.model_category_id && ticket.model_category_id !== ticket.category_id

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-6">
        <div>
          <Link href={homePathFor(user.role)} className="text-sm text-neutral-600 hover:underline">
            ← {isAdmin ? 'Todos los tickets' : 'Mi tablero'}
          </Link>
          <h1 className="mt-2 text-xl font-semibold">
            <span className="mr-2 text-neutral-400 tabular-nums">#{ticket.number}</span>
            {ticket.subject}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={ticket.status} />
            <CategoryBadge
              categoryId={ticket.category_id}
              name={categoryName(ticket.category_id)}
              state={ticket.classification_state}
            />
            <span className="text-sm text-neutral-500">
              {ticket.source === 'manual' ? 'Alta manual' : 'Correo'}
            </span>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          <article className="self-start rounded-lg border border-neutral-200 bg-white">
            <header className="border-b border-neutral-200 px-4 py-3 text-sm">
              <p>
                <span className="font-medium">{ticket.from_name}</span>{' '}
                <span className="text-neutral-500">&lt;{ticket.from_email}&gt;</span>
              </p>
              <p className="text-neutral-500">{formatDate(ticket.received_at)}</p>
            </header>
            <p className="px-4 py-4 text-sm leading-relaxed whitespace-pre-wrap">
              <EmailBody text={ticket.body} />
            </p>
          </article>

          <aside className="space-y-6">
            <section className="rounded-lg border border-neutral-200 bg-white p-4">
              <StatusForm ticketId={ticket.id} status={ticket.status} />
            </section>
            <section
              aria-labelledby="classification"
              className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4"
            >
              <h2 id="classification" className="text-sm font-semibold">
                Clasificación
              </h2>
              {ticket.classification_state === 'classified' ? (
                <dl className="space-y-2 text-sm">
                  <Row label="Categoría">{categoryName(ticket.category_id)}</Row>
                  {wasCorrected && (
                    <Row label="Según el modelo">{categoryName(ticket.model_category_id)}</Row>
                  )}
                  <Row label="Confianza">
                    <ConfidenceBadge confidence={ticket.confidence} />
                  </Row>
                  <Row label="Responsable">
                    {ticket.owner_id
                      ? (directory.people.get(ticket.owner_id) ?? '—')
                      : 'Sin asignar'}
                  </Row>
                  {ticket.reason && (
                    <div>
                      <dt className="text-xs text-neutral-500">Motivo del modelo</dt>
                      <dd className="mt-0.5 text-neutral-800">{ticket.reason}</dd>
                    </div>
                  )}
                  <p className="text-xs text-neutral-400">
                    {ticket.model_name} · prompt {ticket.prompt_version}
                  </p>
                </dl>
              ) : (
                <div className="space-y-2 text-sm">
                  <p className="text-red-800">
                    {ticket.classification_state === 'pending'
                      ? 'Pendiente de clasificar.'
                      : 'El modelo no pudo clasificarlo. No tiene responsable hasta que se clasifique.'}
                  </p>
                  {ticket.classification_error && (
                    <p className="text-xs break-words text-neutral-500">
                      {ticket.classification_error}
                    </p>
                  )}
                </div>
              )}

              {isAdmin && ticket.classification_state !== 'classified' && (
                <ActionButton
                  action={retryTicket.bind(null, ticket.id)}
                  label="Reintentar clasificación"
                  pendingLabel="Clasificando…"
                  variant="primary"
                />
              )}
              {isAdmin && (
                <CategoryForm
                  ticketId={ticket.id}
                  currentCategoryId={ticket.category_id}
                  categories={directory.categories}
                />
              )}
            </section>

            <section
              aria-labelledby="history"
              className="space-y-3 rounded-lg border border-neutral-200 bg-white p-4"
            >
              <h2 id="history" className="text-sm font-semibold">
                Historial
              </h2>
              <ol className="space-y-3 text-sm">
                {events.map((event) => (
                  <li key={event.id}>
                    <p className="font-medium">{EVENT_LABELS[event.type]}</p>
                    <p className="text-neutral-600">{describeChange(event, categoryName)}</p>
                    <p className="text-xs text-neutral-400">
                      {formatDate(event.created_at)} · {actorName(event.actor_id, directory)}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          </aside>
        </div>
      </main>
    </>
  )
}

/** Resalta los localizadores de reserva (NMD-12345) para encontrarlos de un vistazo. */
function EmailBody({ text }: { text: string }) {
  // Con un grupo de captura, split() deja los localizadores en las posiciones impares.
  return text.split(/(NMD-\d{5})/).map((part, index) =>
    index % 2 === 1 ? (
      <span
        key={index}
        className="rounded bg-brand-50 px-1 font-mono text-[0.9em] text-brand-800 ring-1 ring-brand-200"
      >
        {part}
      </span>
    ) : (
      part
    ),
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-xs text-neutral-500">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  )
}

function describeChange(
  event: { type: string; from_value: string | null; to_value: string | null },
  categoryName: (id: string | null) => string,
): string | null {
  const label = (value: string | null) => {
    if (value === null) return '—'
    if (event.type === 'status_changed') return isStatus(value) ? STATUS_LABELS[value] : value
    return categoryName(value)
  }
  if (event.type === 'status_changed' || event.type === 'category_changed') {
    return `${label(event.from_value)} → ${label(event.to_value)}`
  }
  if (event.type === 'classified') return label(event.to_value)
  return null
}

function actorName(actorId: string | null, directory: Directory): string {
  return actorId ? (directory.people.get(actorId) ?? 'Usuario') : 'Sistema'
}
