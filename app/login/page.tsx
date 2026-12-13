import type { Metadata } from 'next'

import { Logo, LogoMark } from '@/components/logo'

import { LoginForm } from './login-form'

export const metadata: Metadata = { title: 'Iniciar sesión · Nomadia' }

const STEPS = [
  'Llega un correo de un cliente.',
  'El modelo lo lee y elige la categoría.',
  'El ticket aparece en el tablero de su responsable.',
]

export default function LoginPage() {
  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-brand-800 p-12 text-white lg:flex">
        <div className="flex items-center gap-2">
          <LogoMark className="size-8" />
          <span className="font-semibold tracking-tight">Nomadia Travel</span>
        </div>
        <div className="max-w-md space-y-6">
          <p className="text-3xl leading-tight font-semibold tracking-tight">
            Cada correo de soporte, en manos de quien sabe resolverlo.
          </p>
          <ol className="space-y-3 text-brand-100">
            {STEPS.map((step, index) => (
              <li key={step} className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs font-semibold text-white">
                  {index + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </div>
        <p className="text-sm text-brand-200">Reservas · Facturación · Incidencias · Técnico</p>
      </aside>

      <main className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm space-y-8">
          <header className="space-y-6">
            <div className="lg:hidden">
              <Logo />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl font-semibold tracking-tight">Iniciar sesión</h1>
              <p className="text-sm text-neutral-500">
                Entra con tu cuenta o elige un usuario de demostración.
              </p>
            </div>
          </header>
          <LoginForm />
        </div>
      </main>
    </div>
  )
}
