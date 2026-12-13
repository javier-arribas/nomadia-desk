'use client'

import { useActionState } from 'react'

import { buttonPrimary, inputClass } from '@/components/ui'

import { createTicket } from '../actions'

/** Formulario de alta manual. No pide categoría: la decide el modelo, como en un correo. */
export function NewTicketForm() {
  const [state, action, pending] = useActionState(createTicket, undefined)
  const errors = state?.fieldErrors ?? {}

  return (
    // key: tras un error, el formulario se vuelve a montar con lo que se había escrito.
    <form
      key={JSON.stringify(state?.values)}
      action={action}
      className="space-y-5 rounded-3xl p-6 glass sm:p-8"
      noValidate
    >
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
        <p
          role="alert"
          className="rounded-xl bg-red-50/90 px-3 py-2 text-sm text-red-800 ring-1 ring-red-200"
        >
          {state.message}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-dashed border-brand-900/15 pt-5">
        <button type="submit" disabled={pending} className={buttonPrimary}>
          {pending ? 'Creando y clasificando…' : 'Crear ticket'}
        </button>
        <p className="text-xs text-brand-900/55">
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
      <label htmlFor={name} className="text-sm font-medium text-brand-950">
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
