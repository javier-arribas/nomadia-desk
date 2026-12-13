import type { Metadata } from 'next'
import { Suspense } from 'react'

import { AppHeader, PageSkeleton } from '@/components/app-header'
import { requireOwner } from '@/lib/auth'
import { listTickets, loadDirectory } from '@/lib/ticket-queries'

import { Board } from './board'

export const metadata: Metadata = { title: 'Mi tablero · Nomadia' }

export default function BoardPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BoardContent />
    </Suspense>
  )
}

async function BoardContent() {
  const user = await requireOwner()
  // Sin filtro por responsable: RLS solo devuelve los tickets de este usuario.
  const [tickets, directory] = await Promise.all([listTickets({}), loadDirectory()])

  const myAreas = directory.categories
    .filter((category) => category.ownerId === user.id)
    .map((category) => category.name)
  const categoryNames = Object.fromEntries(directory.categories.map((c) => [c.id, c.name]))
  const pending = tickets.filter((ticket) => ticket.status !== 'resuelto').length

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-4 py-8 sm:px-6">
        <div className="animate-rise space-y-2">
          <p className="font-mono text-xs tracking-[0.2em] text-brand-700 uppercase">
            Mi tablero{myAreas.length > 0 ? ` · ${myAreas.join(', ')}` : ''}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Hola, {user.fullName.split(' ')[0]}.{' '}
            <span className="text-brand-900/45">
              {pending === 1 ? 'Tienes 1 ticket abierto.' : `Tienes ${pending} tickets abiertos.`}
            </span>
          </h1>
          <p className="text-brand-900/65">
            Arrastra cada tarjeta a su columna, o usa el selector de la tarjeta. Los cambios se
            guardan al momento.
          </p>
        </div>
        <Board tickets={tickets} categoryNames={categoryNames} />
      </main>
    </>
  )
}
