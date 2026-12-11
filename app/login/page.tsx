import type { Metadata } from 'next'

import { LoginForm } from './login-form'

export const metadata: Metadata = { title: 'Iniciar sesión · Nomadia' }

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-neutral-50 px-4 py-12">
      <div className="w-full max-w-sm space-y-8">
        <header className="space-y-1">
          <p className="text-sm font-medium text-neutral-500">Nomadia Travel</p>
          <h1 className="text-2xl font-semibold tracking-tight">Mesa de soporte</h1>
        </header>
        <LoginForm />
      </div>
    </main>
  )
}
