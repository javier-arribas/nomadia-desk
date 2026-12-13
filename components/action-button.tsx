'use client'

import { useActionState } from 'react'

import { buttonPrimary, buttonSecondary } from './ui'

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
        className={variant === 'primary' ? buttonPrimary : buttonSecondary}
      >
        {pending && (
          <span
            aria-hidden
            className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        )}
        {pending ? pendingLabel : label}
      </button>
      <p
        role="status"
        className={`max-w-xs text-xs ${state?.ok === false ? 'text-red-700' : 'text-brand-900/60'}`}
      >
        {state?.message}
      </p>
    </form>
  )
}
