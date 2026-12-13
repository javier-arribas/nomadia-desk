'use client'

import { useActionState } from 'react'

import { buttonSecondary, selectClass } from '@/components/ui'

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
      <label
        htmlFor="status"
        className="text-xs font-semibold tracking-wide text-brand-900/60 uppercase"
      >
        Estado
      </label>
      <div className="flex gap-2">
        <select
          // key: si el estado cambia (p. ej. desde el tablero), el select se reinicia.
          key={status}
          id="status"
          name="status"
          defaultValue={status}
          className={`${selectClass} min-w-0 flex-1`}
        >
          {STATUSES.map((value) => (
            <option key={value} value={value}>
              {STATUS_LABELS[value]}
            </option>
          ))}
        </select>
        <button type="submit" disabled={pending} className={buttonSecondary}>
          {pending ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
      <p
        role="status"
        className={`text-xs ${state?.ok === false ? 'text-red-700' : 'text-brand-900/55'}`}
      >
        {state?.message}
      </p>
    </form>
  )
}
