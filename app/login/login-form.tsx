'use client'

import { useActionState, useRef } from 'react'

import { buttonPrimary, inputClass } from '@/components/ui'

import { signIn } from './actions'

// Usuarios de demostración (también en el README). Un clic y se entra con ese usuario.
const DEMO_USERS = [
  {
    email: 'admin@nomadia.demo',
    name: 'Administración',
    area: 'Todos los tickets',
    initials: 'AD',
    tone: 'from-brand-700 to-brand-950',
  },
  {
    email: 'lucia@nomadia.demo',
    name: 'Lucía Ferrer',
    area: 'Reservas',
    initials: 'LF',
    tone: 'from-sky-400 to-sky-700',
  },
  {
    email: 'marc@nomadia.demo',
    name: 'Marc Oliver',
    area: 'Facturación',
    initials: 'MO',
    tone: 'from-emerald-400 to-emerald-700',
  },
  {
    email: 'irene@nomadia.demo',
    name: 'Irene Salas',
    area: 'Incidencias',
    initials: 'IS',
    tone: 'from-orange-400 to-orange-700',
  },
  {
    email: 'dani@nomadia.demo',
    name: 'Dani Pons',
    area: 'Técnico',
    initials: 'DP',
    tone: 'from-violet-400 to-violet-700',
  },
]
const DEMO_PASSWORD = 'Nomadia2026!'

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, undefined)
  const formRef = useRef<HTMLFormElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  function enterAs(email: string) {
    if (!emailRef.current || !passwordRef.current) return
    emailRef.current.value = email
    passwordRef.current.value = DEMO_PASSWORD
    formRef.current?.requestSubmit()
  }

  return (
    <div className="space-y-8">
      <form ref={formRef} action={action} className="space-y-4">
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
            placeholder="nombre@nomadia.demo"
            className={inputClass}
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
            className={inputClass}
          />
        </div>

        {state?.error && (
          <p role="alert" className="rounded-lg bg-red-50/80 px-3 py-2 text-sm text-red-800">
            {state.error}
          </p>
        )}

        <button type="submit" disabled={pending} className={`${buttonPrimary} w-full`}>
          {pending ? 'Embarcando…' : 'Entrar'}
        </button>
      </form>

      <section aria-labelledby="demo-users" className="space-y-3">
        <div className="flex items-center gap-3">
          <span className="h-px flex-1 bg-brand-900/10" />
          <h3
            id="demo-users"
            className="font-mono text-[0.7rem] tracking-[0.18em] text-brand-900/50 uppercase"
          >
            Entrar como
          </h3>
          <span className="h-px flex-1 bg-brand-900/10" />
        </div>
        <ul className="grid gap-1.5">
          {DEMO_USERS.map((user) => (
            <li key={user.email}>
              <button
                type="button"
                disabled={pending}
                onClick={() => enterAs(user.email)}
                className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm transition hover:bg-white/70 disabled:opacity-60"
              >
                <span
                  aria-hidden
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[0.7rem] font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.35)] ${user.tone}`}
                >
                  {user.initials}
                </span>
                <span className="flex-1">
                  <span className="block font-medium">{user.name}</span>
                  <span className="block text-xs text-brand-900/55">{user.area}</span>
                </span>
                <span
                  aria-hidden
                  className="text-brand-700 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100"
                >
                  →
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="text-center text-xs text-brand-900/50">
          Contraseña de todos: <span className="font-mono">{DEMO_PASSWORD}</span>
        </p>
      </section>
    </div>
  )
}
