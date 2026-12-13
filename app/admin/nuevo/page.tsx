import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'

import { AppHeader, AppHeaderSkeleton } from '@/components/app-header'
import { requireAdmin } from '@/lib/auth'

import { NewTicketForm } from './new-ticket-form'

export const metadata: Metadata = { title: 'Nuevo ticket · Nomadia' }

// Crear el ticket incluye la llamada al modelo.
export const maxDuration = 60

export default function NewTicketPage() {
  return (
    <Suspense fallback={<AppHeaderSkeleton />}>
      <NewTicketContent />
    </Suspense>
  )
}

async function NewTicketContent() {
  const user = await requireAdmin()

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto w-full max-w-2xl flex-1 space-y-6 p-6">
        <div>
          <Link href="/admin" className="text-sm text-neutral-600 hover:underline">
            ← Volver a administración
          </Link>
          <h1 className="mt-2 text-xl font-semibold">Nuevo ticket</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Para incidencias que llegan por otro canal, como una llamada. Se clasifica igual que un
            correo.
          </p>
        </div>
        <NewTicketForm />
      </main>
    </>
  )
}
