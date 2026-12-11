import type { Metadata } from 'next'
import { Suspense } from 'react'

import { AppHeader, AppHeaderSkeleton } from '@/components/app-header'
import { requireAdmin } from '@/lib/auth'

export const metadata: Metadata = { title: 'Administración · Nomadia' }

// Lo que depende de la sesión va dentro de Suspense (Cache Components):
// el esqueleto se sirve al instante y el contenido del usuario llega después.
export default function AdminPage() {
  return (
    <Suspense fallback={<AppHeaderSkeleton />}>
      <AdminContent />
    </Suspense>
  )
}

async function AdminContent() {
  const user = await requireAdmin()

  return (
    <>
      <AppHeader user={user} />
      <main className="flex-1 p-6">
        <h1 className="text-xl font-semibold">Administración</h1>
        <p className="mt-2 text-sm text-neutral-500">Vista de administración en construcción.</p>
      </main>
    </>
  )
}
