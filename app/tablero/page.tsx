import type { Metadata } from 'next'
import { Suspense } from 'react'

import { AppHeader, AppHeaderSkeleton } from '@/components/app-header'
import { requireOwner } from '@/lib/auth'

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

  return (
    <>
      <AppHeader user={user} />
      <main className="flex-1 p-6">
        <h1 className="text-xl font-semibold">Mi tablero</h1>
        <p className="mt-2 text-sm text-neutral-500">Tablero kanban en construcción.</p>
      </main>
    </>
  )
}
