import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'

import { AppHeader, PageSkeleton } from '@/components/app-header'
import { requireAdmin } from '@/lib/auth'

import { NewTicketForm } from './new-ticket-form'

export const metadata: Metadata = { title: 'Nuevo ticket · Nomadia' }

// Crear el ticket incluye la llamada al modelo.
export const maxDuration = 60

export default function NewTicketPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewTicketContent />
    </Suspense>
  )
}

async function NewTicketContent() {
  const user = await requireAdmin()

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="animate-rise">
          <Link
            href="/admin"
            className="text-sm font-medium text-brand-800/70 transition hover:text-brand-900"
          >
            ← Torre de control
          </Link>
          <p className="mt-4 font-mono text-xs font-semibold tracking-[0.25em] text-brand-700/70 uppercase">
            Facturar equipaje · alta manual
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-brand-950">
            Nuevo ticket
          </h1>
          <p className="mt-2 max-w-xl text-sm text-brand-900/65">
            Para incidencias que llegan por otro canal, como una llamada. Se clasifica igual que un
            correo.
          </p>
        </div>
        <NewTicketForm />
      </main>
    </>
  )
}
