'use client'

import { useActionState, useRef } from 'react'

import { signIn } from './actions'

// Usuarios de demostración (también en el README). Rellenan el formulario con un clic.
const DEMO_USERS = [
  { email: 'admin@nomadia.demo', label: 'Administración', detail: 'Ve todos los tickets' },
  { email: 'lucia@nomadia.demo', label: 'Lucía Ferrer', detail: 'Reservas' },
  { email: 'marc@nomadia.demo', label: 'Marc Oliver', detail: 'Facturación' },
  { email: 'irene@nomadia.demo', label: 'Irene Salas', detail: 'Incidencias' },
  { email: 'dani@nomadia.demo', label: 'Dani Pons', detail: 'Técnico' },
]
const DEMO_PASSWORD = 'Nomadia2026!'

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, undefined)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  function fillDemoUser(email: string) {
    if (emailRef.current) emailRef.current.value = email
    if (passwordRef.current) passwordRef.current.value = DEMO_PASSWORD
  }

  return (
    <div className="space-y-8">
      <form action={action} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="email" className="text-sm font-medium">
            Email
          </label>
          <input
            ref={emailRef}
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={state?.email}
            className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="password" className="text-sm font-medium">
            Contraseña
          </label>
          <input
            ref={passwordRef}
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm outline-none focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10"
          />
        </div>

        {state?.error && (
          <p role="alert" className="text-sm text-red-700">
            {state.error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-60"
        >
          {pending ? 'Entrando…' : 'Entrar'}
        </button>
      </form>

      <section aria-labelledby="demo-users" className="space-y-2">
        <h2
          id="demo-users"
          className="text-xs font-medium tracking-wide text-neutral-500 uppercase"
        >
          Usuarios de demostración
        </h2>
        <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white">
          {DEMO_USERS.map((user) => (
            <li key={user.email}>
              <button
                type="button"
                onClick={() => fillDemoUser(user.email)}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-neutral-50"
              >
                <span className="font-medium">{user.label}</span>
                <span className="text-neutral-500">{user.detail}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="text-xs text-neutral-500">Contraseña de todos: {DEMO_PASSWORD}</p>
      </section>
    </div>
  )
}
