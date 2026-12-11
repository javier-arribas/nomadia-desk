'use client'

import { useActionState } from 'react'

import { changeCategory } from '@/app/admin/actions'

/** Corrección manual de la categoría (solo administración). */
export function CategoryForm({
  ticketId,
  currentCategoryId,
  categories,
}: {
  ticketId: string
  currentCategoryId: string | null
  categories: { id: string; name: string }[]
}) {
  const [state, action, pending] = useActionState(changeCategory.bind(null, ticketId), undefined)

  return (
    <form action={action} className="space-y-2">
      <label htmlFor="categoryId" className="text-xs font-medium text-neutral-600">
        Corregir categoría
      </label>
      <div className="flex gap-2">
        <select
          id="categoryId"
          name="categoryId"
          defaultValue={currentCategoryId ?? ''}
          required
          className="flex-1 rounded-lg border border-neutral-300 bg-white px-2 py-1.5 text-sm"
        >
          <option value="" disabled>
            Elige una categoría
          </option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium hover:bg-neutral-50 disabled:opacity-60"
        >
          {pending ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
      <p
        role="status"
        className={`text-xs ${state?.ok === false ? 'text-red-700' : 'text-neutral-500'}`}
      >
        {state?.message}
      </p>
    </form>
  )
}
