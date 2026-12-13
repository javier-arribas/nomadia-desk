'use client'

import { useEffect } from 'react'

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
      <div className="space-y-2">
        <h1 className="text-xl font-semibold">Algo ha fallado</h1>
        <p className="max-w-sm text-sm text-neutral-500">
          No hemos podido cargar esta página. Vuelve a intentarlo en unos segundos.
        </p>
      </div>
      <button
        type="button"
        onClick={() => retry()}
        className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800"
      >
        Reintentar
      </button>
    </main>
  )
}
