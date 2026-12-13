import type { Metadata } from 'next'

import { DeparturesBoard } from '@/components/departures-board'
import { Logo } from '@/components/logo'

import { LoginForm } from './login-form'

export const metadata: Metadata = { title: 'Iniciar sesión · Nomadia' }

export default function LoginPage() {
  return (
    <div className="mx-auto grid w-full max-w-7xl flex-1 items-center gap-12 px-6 py-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:py-16">
      <section aria-labelledby="hero" className="animate-rise space-y-8">
        <Logo subtitle="Travel · Mesa de soporte" />
        <div className="space-y-4">
          <h1
            id="hero"
            className="max-w-xl text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-5xl"
          >
            Cada correo sale hacia{' '}
            <span className="bg-gradient-to-r from-brand-600 via-brand-500 to-sunset-500 bg-clip-text text-transparent">
              su puerta de embarque.
            </span>
          </h1>
          <p className="max-w-lg text-lg text-pretty text-brand-900/70">
            Un modelo de lenguaje lee cada correo de soporte, decide qué equipo debe atenderlo y lo
            deja en el tablero de su responsable.
          </p>
        </div>
        {/* 29 casillas (~610 px): cabe a una columna desde md y a dos columnas desde xl. */}
        <div className="hidden md:block lg:hidden xl:block">
          <DeparturesBoard />
        </div>
      </section>

      <main className="animate-rise [animation-delay:120ms]">
        <div className="mx-auto w-full max-w-md rounded-3xl p-8 glass sm:p-10">
          <header className="mb-8 space-y-1.5">
            <p className="font-mono text-xs tracking-[0.2em] text-brand-700 uppercase">
              Tarjeta de embarque
            </p>
            <h2 className="text-2xl font-semibold tracking-tight">Iniciar sesión</h2>
            <p className="text-sm text-brand-900/60">
              Entra con tu cuenta o elige un usuario de demostración.
            </p>
          </header>
          <LoginForm />
        </div>
      </main>
    </div>
  )
}
