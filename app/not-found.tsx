import type { Metadata } from 'next'
import Link from 'next/link'

import { Logo } from '@/components/logo'
import { buttonPrimary } from '@/components/ui'

export const metadata: Metadata = { title: 'No encontrado · Nomadia' }

/**
 * También se muestra cuando un responsable abre un ticket que no es suyo:
 * RLS no lo devuelve y, para él, ese ticket no existe.
 */
export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      <Logo />
      <div className="max-w-md animate-rise space-y-3 rounded-3xl px-8 py-10 glass">
        <p className="font-mono text-5xl font-semibold tracking-[0.2em] text-brand-900/80">404</p>
        <p className="font-mono text-xs font-semibold tracking-[0.25em] text-sunset-500 uppercase">
          Vuelo no encontrado
        </p>
        <h1 className="text-xl font-semibold text-brand-950">No hemos encontrado esta página</h1>
        <p className="text-sm text-brand-900/60">
          Puede que el enlace no sea correcto o que el ticket no esté asignado a ti.
        </p>
      </div>
      <Link href="/" className={buttonPrimary}>
        Volver al inicio
      </Link>
    </main>
  )
}
