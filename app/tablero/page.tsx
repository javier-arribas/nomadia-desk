import type { Metadata } from 'next'
import { Suspense } from 'react'

import { AppHeader, AppHeaderSkeleton } from '@/components/app-header'
import { requireOwner } from '@/lib/auth'
import { listTickets, loadDirectory } from '@/lib/ticket-queries'

import { Board } from './board'

export const metadata: Metadata = { title: 'Mi tablero · Nomadia' }

export default function BoardPage() {
  return (
    <Suspense fallback={<AppHeaderSkeleton />}>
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

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-2 p-6">
        <h1 className="text-xl font-semibold">Mi tablero</h1>
        <p className="text-sm text-neutral-500">
          {myAreas.length > 0 ? `${myAreas.join(', ')} · ` : ''}
          {tickets.length} tickets. Arrastra una tarjeta a otra columna para cambiar su estado.
        </p>
        <Board tickets={tickets} categoryNames={categoryNames} />
      </main>
    </>
  )
}
