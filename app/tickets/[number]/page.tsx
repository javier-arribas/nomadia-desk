import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'

import { retryTicket } from '@/app/admin/actions'
import { ActionButton } from '@/components/action-button'
import { AppHeader, PageSkeleton } from '@/components/app-header'
import { CATEGORY_TONES, CategoryBadge, ConfidenceBadge, StatusBadge } from '@/components/badges'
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
  const classified = ticket.classification_state === 'classified'
  const ownerName = ticket.owner_id ? (directory.people.get(ticket.owner_id) ?? '—') : 'Sin asignar'
  const tone = ticket.category_id ? CATEGORY_TONES[ticket.category_id] : undefined

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <Link
          href={homePathFor(user.role)}
          className="inline-flex items-center gap-1 text-sm font-medium text-brand-800/70 transition hover:text-brand-900"
        >
          ← {isAdmin ? 'Todos los tickets' : 'Mi tablero'}
        </Link>

        {/* Cabecera como tarjeta de embarque: código, asunto y ruta del correo. */}
        <section className="animate-rise overflow-hidden rounded-3xl glass">
          {tone && <div className={`h-1.5 bg-gradient-to-r ${tone.bar}`} aria-hidden />}
          <div className="space-y-6 p-6 sm:p-8">
            <div className="space-y-3">
              <p className="font-mono text-xs font-semibold tracking-[0.25em] text-brand-700/70 uppercase">
                NMD · {String(ticket.number).padStart(3, '0')}
                <span className="mx-2 text-brand-900/25">/</span>
                {ticket.source === 'manual' ? 'Alta manual' : 'Correo entrante'}
              </p>
              <h1 className="max-w-4xl text-2xl font-semibold tracking-tight text-balance text-brand-950 sm:text-3xl">
                {ticket.subject}
              </h1>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={ticket.status} />
                <CategoryBadge
                  categoryId={ticket.category_id}
                  name={categoryName(ticket.category_id)}
                  state={ticket.classification_state}
                />
                <ConfidenceBadge confidence={ticket.confidence} />
              </div>
            </div>

            <ol
              aria-label="Ruta del ticket"
              className="grid gap-4 border-t border-dashed border-brand-900/15 pt-6 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center"
            >
              <RouteStop label="Origen" value={ticket.from_name} detail={ticket.from_email} />
              <RouteArrow />
              <RouteStop
                label="Puerta"
                value={classified ? categoryName(ticket.category_id) : 'Sin clasificar'}
                detail={classified ? 'Clasificado por IA' : 'Pendiente de modelo'}
              />
              <RouteArrow />
              <RouteStop
                label="Destino"
                value={ownerName}
                detail={ticket.owner_id ? 'Responsable del equipo' : 'Esperando puerta'}
              />
            </ol>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
          <article className="self-start overflow-hidden rounded-3xl glass-solid">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-900/10 px-6 py-4 text-sm">
              <p className="flex items-center gap-3">
                <span
                  className="from-brand-400 grid size-9 place-items-center rounded-full bg-gradient-to-br to-brand-700 text-xs font-semibold text-white"
                  aria-hidden
                >
                  {initials(ticket.from_name)}
                </span>
                <span>
                  <span className="block font-medium text-brand-950">{ticket.from_name}</span>
                  <span className="text-brand-900/55">{ticket.from_email}</span>
                </span>
              </p>
              <p className="text-brand-900/55 tabular-nums">{formatDate(ticket.received_at)}</p>
            </header>
            <p className="px-6 py-6 text-[0.95rem] leading-relaxed whitespace-pre-wrap text-brand-950/90">
              <EmailBody text={ticket.body} />
            </p>
          </article>

          <aside className="space-y-4">
            <section className="rounded-3xl p-5 glass">
              <StatusForm ticketId={ticket.id} status={ticket.status} />
            </section>

            <section aria-labelledby="classification" className="space-y-4 rounded-3xl p-5 glass">
              <h2 id="classification" className={sectionTitle}>
                Clasificación
              </h2>
              {classified ? (
                <dl className="space-y-2.5 text-sm">
                  <Row label="Categoría">{categoryName(ticket.category_id)}</Row>
                  {wasCorrected && (
                    <Row label="Según el modelo">{categoryName(ticket.model_category_id)}</Row>
                  )}
                  <Row label="Confianza">
                    <ConfidenceBadge confidence={ticket.confidence} />
                  </Row>
                  <Row label="Responsable">{ownerName}</Row>
                  {ticket.reason && (
                    <div className="rounded-2xl bg-white/60 p-3 ring-1 ring-white/80">
                      <dt className="text-xs font-medium text-brand-900/55">Motivo del modelo</dt>
                      <dd className="mt-1 text-brand-950/85">{ticket.reason}</dd>
                    </div>
                  )}
                  <p className="font-mono text-[0.7rem] text-brand-900/40">
                    {ticket.model_name} · prompt {ticket.prompt_version}
                  </p>
                </dl>
              ) : (
                <div className="space-y-2 rounded-2xl bg-red-50/80 p-3 text-sm ring-1 ring-red-200">
                  <p className="text-red-800">
                    {ticket.classification_state === 'pending'
                      ? 'Pendiente de clasificar.'
                      : 'El modelo no pudo clasificarlo. No tiene responsable hasta que se clasifique.'}
                  </p>
                  {ticket.classification_error && (
                    <p className="text-xs break-words text-red-900/60">
                      {ticket.classification_error}
                    </p>
                  )}
                </div>
              )}

              {isAdmin && !classified && (
                <ActionButton
                  action={retryTicket.bind(null, ticket.id)}
                  label="Reintentar clasificación"
                  pendingLabel="Clasificando…"
                  variant="primary"
                />
              )}
              {isAdmin && (
                <div className="border-t border-dashed border-brand-900/15 pt-4">
                  <CategoryForm
                    ticketId={ticket.id}
                    currentCategoryId={ticket.category_id}
                    categories={directory.categories}
                  />
                </div>
              )}
            </section>

            <section aria-labelledby="history" className="space-y-4 rounded-3xl p-5 glass">
              <h2 id="history" className={sectionTitle}>
                Historial
              </h2>
              <ol className="relative space-y-4 border-l border-brand-900/15 pl-5 text-sm">
                {events.map((event) => (
                  <li key={event.id} className="relative">
                    <span
                      className="absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full bg-brand-500 ring-4 ring-white/70"
                      aria-hidden
                    />
                    <p className="font-medium text-brand-950">{EVENT_LABELS[event.type]}</p>
                    <p className="text-brand-900/70">{describeChange(event, categoryName)}</p>
                    <p className="text-xs text-brand-900/45">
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

const sectionTitle = 'text-xs font-semibold tracking-wide text-brand-900/60 uppercase'

function RouteStop({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <li className="min-w-0">
      <p className="font-mono text-[0.65rem] font-semibold tracking-[0.25em] text-brand-700/60 uppercase">
        {label}
      </p>
      <p className="truncate text-lg font-semibold text-brand-950">{value}</p>
      <p className="truncate text-xs text-brand-900/55">{detail}</p>
    </li>
  )
}

function RouteArrow() {
  return (
    <li aria-hidden className="hidden items-center gap-2 text-brand-500 sm:flex">
      <span className="h-px w-10 border-t border-dashed border-brand-500/60" />
      <svg viewBox="0 0 24 24" className="size-5 rotate-90" fill="currentColor">
        <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" />
      </svg>
      <span className="h-px w-10 border-t border-dashed border-brand-500/60" />
    </li>
  )
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

/** Resalta los localizadores de reserva (NMD-12345) para encontrarlos de un vistazo. */
function EmailBody({ text }: { text: string }) {
  // Con un grupo de captura, split() deja los localizadores en las posiciones impares.
  return text.split(/(NMD-\d{5})/).map((part, index) =>
    index % 2 === 1 ? (
      <span
        key={index}
        className="rounded-md bg-sunset-300/30 px-1 font-mono text-[0.9em] text-brand-900 ring-1 ring-sunset-400/50"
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
      <dt className="text-xs text-brand-900/55">{label}</dt>
      <dd className="text-right font-medium text-brand-950">{children}</dd>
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
