'use client'

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import Link from 'next/link'
import { useId, useOptimistic, useState, useTransition, type ReactNode } from 'react'

import { changeStatus } from '@/app/tickets/actions'
import { CATEGORY_TONES, CategoryBadge, ConfidenceBadge, STATUS_DOT } from '@/components/badges'
import {
  formatDate,
  isStatus,
  STATUS_LABELS,
  STATUSES,
  type ClassificationState,
  type TicketStatus,
} from '@/lib/labels'

export type BoardTicket = {
  id: string
  number: number
  subject: string
  from_name: string
  received_at: string
  status: TicketStatus
  category_id: string | null
  confidence: number | null
  classification_state: ClassificationState
}

/**
 * Tablero kanban del responsable.
 *
 * Al soltar una tarjeta en otra columna se mueve al instante (useOptimistic) y
 * se guarda con una Server Action. Si el guardado falla, React descarta el
 * cambio optimista: la tarjeta vuelve a su columna y se muestra el error.
 * Al recargar, el estado sale de la base de datos.
 *
 * Alternativas al arrastre: el teclado (Espacio para coger, flechas, Espacio
 * para soltar) y el selector «Mover a» de cada tarjeta, útil también en móvil.
 */
export function Board({
  tickets,
  categoryNames,
}: {
  tickets: BoardTicket[]
  categoryNames: Record<string, string>
}) {
  const [optimisticTickets, moveOptimistic] = useOptimistic(
    tickets,
    (current, move: { id: string; status: TicketStatus }) =>
      current.map((ticket) =>
        ticket.id === move.id ? { ...ticket, status: move.status } : ticket,
      ),
  )
  const [, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const dndId = useId()

  const sensors = useSensors(
    // Hay que mover el puntero unos píxeles para empezar a arrastrar,
    // así un clic normal sigue abriendo el ticket.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  )

  function move(ticketId: string, status: TicketStatus) {
    const ticket = optimisticTickets.find((t) => t.id === ticketId)
    if (!ticket || ticket.status === status) return

    setError(null)
    startTransition(async () => {
      moveOptimistic({ id: ticketId, status })
      const result = await changeStatus(ticketId, status)
      if (!result?.ok) setError(result?.message ?? 'No se pudo mover el ticket.')
    })
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id))
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null)
    const status = event.over ? String(event.over.id) : null
    if (status && isStatus(status)) move(String(event.active.id), status)
  }

  const subjectOf = (id: string | number) =>
    optimisticTickets.find((t) => t.id === String(id))?.subject ?? 'el ticket'
  const columnOf = (id: string | number | undefined) =>
    id !== undefined && isStatus(String(id)) ? STATUS_LABELS[String(id) as TicketStatus] : null

  // Mensajes para lectores de pantalla, en español.
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Has cogido «${subjectOf(active.id)}».`,
    onDragOver: ({ active, over }) =>
      over ? `«${subjectOf(active.id)}» está sobre la columna ${columnOf(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `«${subjectOf(active.id)}» se ha movido a ${columnOf(over.id)}.`
        : `«${subjectOf(active.id)}» se ha soltado fuera de las columnas.`,
    onDragCancel: ({ active }) => `Se ha cancelado el movimiento de «${subjectOf(active.id)}».`,
  }

  const activeTicket = activeId ? optimisticTickets.find((t) => t.id === activeId) : undefined

  return (
    <div className="space-y-3">
      <p role="alert" className="min-h-5 text-sm text-red-700">
        {error}
      </p>
      <DndContext
        // id estable: evita diferencias entre el HTML del servidor y el del cliente.
        id={dndId}
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveId(null)}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              'Pulsa Espacio para coger el ticket, usa las flechas para moverlo entre columnas y vuelve a pulsar Espacio para soltarlo. Escape cancela.',
          },
        }}
      >
        <div className="grid auto-cols-[85%] grid-flow-col gap-4 overflow-x-auto pb-4 sm:auto-cols-[minmax(17rem,1fr)] lg:grid-flow-row lg:grid-cols-4">
          {STATUSES.map((status) => {
            const column = optimisticTickets.filter((ticket) => ticket.status === status)
            return (
              <Column key={status} status={status} count={column.length}>
                {column.map((ticket) => (
                  <DraggableCard
                    key={ticket.id}
                    ticket={ticket}
                    categoryName={categoryNames[ticket.category_id ?? '']}
                    onMove={move}
                  />
                ))}
              </Column>
            )
          })}
        </div>
        <DragOverlay>
          {activeTicket && (
            <div className="[filter:drop-shadow(0_24px_32px_rgb(16_42_56/0.3))]">
              <Card
                ticket={activeTicket}
                categoryName={categoryNames[activeTicket.category_id ?? '']}
                dragging
              />
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </div>
  )
}

function Column({
  status,
  count,
  children,
}: {
  status: TicketStatus
  count: number
  children: ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status })
  const headingId = `column-${status}`

  return (
    <section
      ref={setNodeRef}
      aria-labelledby={headingId}
      className={`flex min-h-[28rem] flex-col rounded-3xl p-3 glass transition ${
        isOver ? 'ring-brand-400/70 bg-white/75 ring-2' : ''
      }`}
    >
      <h2
        id={headingId}
        className="mb-3 flex items-center justify-between px-1.5 pt-1 text-sm font-semibold"
      >
        <span className="flex items-center gap-2">
          <span className={`size-2 rounded-full ${STATUS_DOT[status]}`} aria-hidden />
          {STATUS_LABELS[status]}
        </span>
        <span className="rounded-full bg-brand-900/[0.06] px-2 py-0.5 font-mono text-xs text-brand-900/60 tabular-nums">
          {count}
        </span>
      </h2>
      <ul className="flex flex-1 flex-col gap-3">
        {children}
        {count === 0 && (
          <li className="flex min-h-32 flex-1 flex-col items-center justify-start gap-1 rounded-2xl border border-dashed border-brand-900/15 px-6 pt-10 pb-6 text-center text-xs text-brand-900/45">
            <span aria-hidden className="text-lg">
              ✈
            </span>
            Pista libre
          </li>
        )}
      </ul>
    </section>
  )
}

function DraggableCard({
  ticket,
  categoryName,
  onMove,
}: {
  ticket: BoardTicket
  categoryName: string | undefined
  onMove: (ticketId: string, status: TicketStatus) => void
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: ticket.id })

  return (
    <li
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      // La sombra va aquí con drop-shadow: respeta las muescas recortadas de la tarjeta.
      className="touch-none rounded-2xl [filter:drop-shadow(0_1px_1px_rgb(16_42_56/0.08))_drop-shadow(0_8px_16px_rgb(16_42_56/0.1))] outline-none"
    >
      <Card ticket={ticket} categoryName={categoryName} faded={isDragging} onMove={onMove} />
    </li>
  )
}

/** Altura del talón de la tarjeta: ahí van las muescas y la línea troquelada. */
const STUB_HEIGHT = '2.75rem'

/**
 * Tarjeta de embarque: el cuerpo con el código, el asunto y el remitente, y un
 * talón separado por una línea troquelada con dos muescas recortadas (máscara
 * CSS: se ve lo que hay detrás, no un círculo pintado).
 */
function Card({
  ticket,
  categoryName,
  faded = false,
  dragging = false,
  onMove,
}: {
  ticket: BoardTicket
  categoryName: string | undefined
  faded?: boolean
  dragging?: boolean
  onMove?: (ticketId: string, status: TicketStatus) => void
}) {
  const tone = CATEGORY_TONES[ticket.category_id ?? '']
  const notch = `calc(100% - ${STUB_HEIGHT})`

  return (
    <article
      style={{
        maskImage: `radial-gradient(circle 7px at 0 ${notch}, transparent 96%, black), radial-gradient(circle 7px at 100% ${notch}, transparent 96%, black)`,
        maskSize: '51% 100%',
        maskPosition: 'left, right',
        maskRepeat: 'no-repeat',
      }}
      className={`relative cursor-grab bg-gradient-to-b from-white to-white/90 text-sm transition ${
        dragging ? 'rotate-[1.5deg] cursor-grabbing' : 'hover:-translate-y-0.5'
      } ${faded ? 'opacity-35' : ''} rounded-2xl`}
    >
      <span
        aria-hidden
        className={`absolute inset-x-4 top-0 h-[3px] rounded-b-full bg-gradient-to-r ${tone?.bar ?? 'from-red-400 to-red-500'}`}
      />
      <div className="space-y-1.5 px-4 pt-3.5 pb-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[0.7rem] tracking-[0.12em] text-brand-900/50">
            NMD · {String(ticket.number).padStart(3, '0')}
          </span>
          <ConfidenceBadge confidence={ticket.confidence} showLabel={false} />
        </div>
        <Link
          href={`/tickets/${ticket.number}`}
          // Enter sobre el enlace abre el ticket; no debe empezar un arrastre.
          onKeyDown={(event) => event.stopPropagation()}
          className="line-clamp-2 block leading-snug font-medium text-brand-950 hover:text-brand-700"
        >
          {ticket.subject}
        </Link>
        <p className="truncate text-xs text-brand-900/55">
          {ticket.from_name} · <span className="font-mono">{formatDate(ticket.received_at)}</span>
        </p>
      </div>

      <div
        style={{ height: STUB_HEIGHT }}
        className="flex items-center justify-between gap-2 border-t-2 border-dashed border-brand-900/10 px-4"
      >
        <div className="flex min-w-0">
          <CategoryBadge
            categoryId={ticket.category_id}
            name={categoryName}
            state={ticket.classification_state}
          />
        </div>
        {onMove && (
          <label className="flex shrink-0 items-center text-xs text-brand-900/50">
            <span className="sr-only">Mover a</span>
            <select
              value={ticket.status}
              onChange={(event) => {
                if (isStatus(event.target.value)) onMove(ticket.id, event.target.value)
              }}
              // Las teclas y clics del selector no deben empezar un arrastre.
              onKeyDown={(event) => event.stopPropagation()}
              onPointerDown={(event) => event.stopPropagation()}
              title="Mover a otra columna"
              className="max-w-28 cursor-pointer rounded-lg border-0 bg-brand-900/[0.05] py-1 pr-6 pl-2 text-xs text-brand-900/80 transition hover:bg-brand-900/10"
            >
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </article>
  )
}
