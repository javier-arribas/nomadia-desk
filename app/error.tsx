'use client'

import { useEffect } from 'react'

import { buttonPrimary } from '@/components/ui'

/**
 * Error inesperado en una página (p. ej. la base de datos no responde).
 * retry() vuelve a pedir los datos y renderiza otra vez la página (Next 16).
 */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      <div className="max-w-md space-y-3 rounded-3xl px-8 py-10 glass">
        <p className="font-mono text-xs font-semibold tracking-[0.25em] text-sunset-500 uppercase">
          Vuelo retrasado
        </p>
        <h1 className="text-xl font-semibold text-brand-950">Algo ha fallado</h1>
        <p className="text-sm text-brand-900/60">
          No hemos podido cargar esta página. Vuelve a intentarlo en unos segundos.
        </p>
      </div>
      <button type="button" onClick={() => retry()} className={buttonPrimary}>
        Reintentar
      </button>
    </main>
  )
}
