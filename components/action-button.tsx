'use client'

import { useActionState } from 'react'

type ActionState = { ok: boolean; message: string } | undefined

/**
 * Botón que lanza una Server Action y muestra su resultado debajo.
 * Es un formulario con useActionState: el resultado de la acción vuelve como estado.
 */
export function ActionButton({
  action,
  label,
  pendingLabel,
  variant = 'secondary',
}: {
  action: (state: ActionState) => Promise<ActionState>
  label: string
  pendingLabel: string
  variant?: 'primary' | 'secondary'
}) {
  const [state, run, pending] = useActionState(action, undefined)

  return (
    <form action={run} className="flex flex-col items-start gap-1">
      <button
        type="submit"
        disabled={pending}
        className={
          variant === 'primary'
            ? 'rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-60'
            : 'rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-neutral-50 disabled:opacity-60'
        }
      >
        {pending ? pendingLabel : label}
      </button>
      <p
        role="status"
        className={`max-w-xs text-xs ${state?.ok === false ? 'text-red-700' : 'text-neutral-500'}`}
      >
        {state?.message}
      </p>
    </form>
  )
}
