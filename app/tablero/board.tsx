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
import { CategoryBadge, ConfidenceBadge } from '@/components/badges'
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
        <div className="grid auto-cols-[minmax(16rem,1fr)] grid-flow-col gap-4 overflow-x-auto pb-2 lg:grid-flow-row lg:grid-cols-4">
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
            <Card
              ticket={activeTicket}
              categoryName={categoryNames[activeTicket.category_id ?? '']}
              dragging
            />
          )}
        </DragOverlay>
      </DndContext>
    </div>
  )
}

const STATUS_DOT: Record<TicketStatus, string> = {
  nuevo: 'bg-blue-500',
  en_curso: 'bg-amber-500',
  esperando_cliente: 'bg-neutral-400',
  resuelto: 'bg-green-500',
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
      className={`flex min-h-64 flex-col rounded-lg border p-3 transition-colors ${
        isOver ? 'border-brand-500 bg-brand-50' : 'border-neutral-200 bg-neutral-100/70'
      }`}
    >
      <h2 id={headingId} className="mb-3 flex items-center justify-between text-sm font-semibold">
        <span className="flex items-center gap-2">
          <span className={`size-2 rounded-full ${STATUS_DOT[status]}`} aria-hidden />
          {STATUS_LABELS[status]}
        </span>
        <span className="rounded-full bg-white px-2 text-xs font-medium text-neutral-500 tabular-nums ring-1 ring-neutral-200">
          {count}
        </span>
      </h2>
      <ul className="flex flex-1 flex-col gap-2">
        {children}
        {count === 0 && (
          <li className="rounded-md border border-dashed border-neutral-300 p-4 text-center text-xs text-neutral-400">
            Sin tickets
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
    <li ref={setNodeRef} {...attributes} {...listeners} className="touch-none outline-none">
      <Card ticket={ticket} categoryName={categoryName} faded={isDragging} onMove={onMove} />
    </li>
  )
}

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
  return (
    <article
      className={`cursor-grab space-y-2 rounded-md border bg-white p-3 text-sm shadow-sm ${
        dragging ? 'rotate-1 cursor-grabbing border-neutral-400 shadow-lg' : 'border-neutral-200'
      } ${faded ? 'opacity-40' : ''}`}
    >
      <Link
        href={`/tickets/${ticket.number}`}
        // Enter sobre el enlace abre el ticket; no debe empezar un arrastre.
        onKeyDown={(event) => event.stopPropagation()}
        className="block font-medium hover:underline"
      >
        <span className="mr-1 text-neutral-400 tabular-nums">#{ticket.number}</span>
        {ticket.subject}
      </Link>
      <p className="text-xs text-neutral-500">
        {ticket.from_name} · {formatDate(ticket.received_at)}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <CategoryBadge
          categoryId={ticket.category_id}
          name={categoryName}
          state={ticket.classification_state}
        />
        <ConfidenceBadge confidence={ticket.confidence} />
      </div>
      {onMove && (
        <label className="flex items-center gap-2 text-xs text-neutral-500">
          Mover a
          <select
            value={ticket.status}
            onChange={(event) => {
              if (isStatus(event.target.value)) onMove(ticket.id, event.target.value)
            }}
            // Las teclas y clics del selector no deben empezar un arrastre.
            onKeyDown={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
            className="rounded border border-neutral-300 bg-white px-1 py-0.5 text-xs text-neutral-800"
          >
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </label>
      )}
    </article>
  )
}
