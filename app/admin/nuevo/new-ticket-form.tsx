'use client'

import { useActionState } from 'react'

import { createTicket } from '../actions'

const inputClass =
  'w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10 aria-invalid:border-red-500'

/** Formulario de alta manual. No pide categoría: la decide el modelo, como en un correo. */
export function NewTicketForm() {
  const [state, action, pending] = useActionState(createTicket, undefined)
  const errors = state?.fieldErrors ?? {}

  return (
    // key: tras un error, el formulario se vuelve a montar con lo que se había escrito.
    <form key={JSON.stringify(state?.values)} action={action} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre del remitente" name="fromName" error={errors.fromName}>
          <input
            id="fromName"
            name="fromName"
            required
            maxLength={120}
            defaultValue={state?.values.fromName}
            aria-invalid={Boolean(errors.fromName)}
            aria-describedby={errors.fromName ? 'fromName-error' : undefined}
            className={inputClass}
          />
        </Field>
        <Field label="Email del remitente" name="fromEmail" error={errors.fromEmail}>
          <input
            id="fromEmail"
            name="fromEmail"
            type="email"
            required
            defaultValue={state?.values.fromEmail}
            aria-invalid={Boolean(errors.fromEmail)}
            aria-describedby={errors.fromEmail ? 'fromEmail-error' : undefined}
            className={inputClass}
          />
        </Field>
      </div>
      <Field label="Asunto" name="subject" error={errors.subject}>
        <input
          id="subject"
          name="subject"
          required
          maxLength={200}
          defaultValue={state?.values.subject}
          aria-invalid={Boolean(errors.subject)}
          aria-describedby={errors.subject ? 'subject-error' : undefined}
          className={inputClass}
        />
      </Field>
      <Field label="Mensaje" name="body" error={errors.body}>
        <textarea
          id="body"
          name="body"
          required
          rows={8}
          maxLength={10_000}
          defaultValue={state?.values.body}
          aria-invalid={Boolean(errors.body)}
          aria-describedby={errors.body ? 'body-error' : undefined}
          className={inputClass}
        />
      </Field>

      {state?.message && (
        <p role="alert" className="text-sm text-red-700">
          {state.message}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-60"
        >
          {pending ? 'Creando y clasificando…' : 'Crear ticket'}
        </button>
        <p className="text-xs text-neutral-500">
          El modelo elegirá la categoría y el ticket irá a su responsable.
        </p>
      </div>
    </form>
  )
}

function Field({
  label,
  name,
  error,
  children,
}: {
  label: string
  name: string
  error: string | undefined
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${name}-error`} className="text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}
