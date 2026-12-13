'use client'

import { useActionState } from 'react'

import { changeStatusFromForm } from '@/app/tickets/actions'
import { STATUS_LABELS, STATUSES, type TicketStatus } from '@/lib/labels'

/** Cambio de estado desde el detalle: alternativa al arrastre del tablero. */
export function StatusForm({ ticketId, status }: { ticketId: string; status: TicketStatus }) {
  const [state, action, pending] = useActionState(
    changeStatusFromForm.bind(null, ticketId),
    undefined,
  )

  return (
    <form action={action} className="space-y-2">
      <label htmlFor="status" className="text-xs font-medium text-neutral-600">
        Estado
      </label>
      <div className="flex gap-2">
        <select
          // key: si el estado cambia (p. ej. desde el tablero), el select se reinicia.
          key={status}
          id="status"
          name="status"
          defaultValue={status}
          className="flex-1 rounded-lg border border-neutral-300 bg-white px-2 py-1.5 text-sm"
        >
          {STATUSES.map((value) => (
            <option key={value} value={value}>
              {STATUS_LABELS[value]}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-neutral-50 disabled:opacity-60"
        >
          {pending ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
      <p
        role="status"
        className={`text-xs ${state?.ok === false ? 'text-red-700' : 'text-neutral-500'}`}
      >
        {state?.message}
      </p>
    </form>
  )
}
