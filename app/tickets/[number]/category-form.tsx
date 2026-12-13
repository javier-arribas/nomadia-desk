'use client'

import { useActionState } from 'react'

import { buttonSecondary, selectClass } from '@/components/ui'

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
      <label
        htmlFor="categoryId"
        className="text-xs font-semibold tracking-wide text-brand-900/60 uppercase"
      >
        Corregir categoría
      </label>
      <div className="flex gap-2">
        <select
          id="categoryId"
          name="categoryId"
          defaultValue={currentCategoryId ?? ''}
          required
          className={`${selectClass} min-w-0 flex-1`}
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
        <button type="submit" disabled={pending} className={buttonSecondary}>
          {pending ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
      <p
        role="status"
        className={`text-xs ${state?.ok === false ? 'text-red-700' : 'text-brand-900/55'}`}
      >
        {state?.message}
      </p>
    </form>
  )
}
