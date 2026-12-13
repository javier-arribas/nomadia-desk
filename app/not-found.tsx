import type { Metadata } from 'next'
import Link from 'next/link'

import { Logo } from '@/components/logo'

export const metadata: Metadata = { title: 'No encontrado · Nomadia' }

/**
 * También se muestra cuando un responsable abre un ticket que no es suyo:
 * RLS no lo devuelve y, para él, ese ticket no existe.
 */
export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      <Logo />
      <div className="space-y-2">
        <h1 className="text-xl font-semibold">No hemos encontrado esta página</h1>
        <p className="max-w-sm text-sm text-neutral-500">
          Puede que el enlace no sea correcto o que el ticket no esté asignado a ti.
        </p>
      </div>
      <Link
        href="/"
        className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800"
      >
        Volver al inicio
      </Link>
    </main>
  )
}
