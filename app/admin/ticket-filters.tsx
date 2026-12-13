'use client'

import Form from 'next/form'
import Link from 'next/link'
import type { ChangeEvent } from 'react'

import { buttonSecondary, selectClass } from '@/components/ui'
import { STATUSES, STATUS_LABELS, UNCLASSIFIED_FILTER } from '@/lib/labels'

type Option = { value: string; label: string }

/**
 * Filtros de la lista. Son un formulario GET: los valores viajan en la URL
 * (?estado=…&categoria=…&responsable=…) y el filtrado se hace en el servidor.
 * Así los filtros se pueden compartir o recargar, y funcionan sin JavaScript.
 */
export function TicketFilters({
  categories,
  owners,
  current,
}: {
  categories: Option[]
  owners: Option[]
  current: { estado?: string; categoria?: string; responsable?: string; revisar?: boolean }
}) {
  // Con JavaScript, cada cambio aplica el filtro sin pulsar el botón.
  const submitOnChange = (event: ChangeEvent<HTMLSelectElement>) =>
    event.currentTarget.form?.requestSubmit()

  const statusOptions: Option[] = [
    ...STATUSES.map((status) => ({ value: status, label: STATUS_LABELS[status] })),
    { value: UNCLASSIFIED_FILTER, label: 'Sin clasificar' },
  ]
  const hasFilters = Boolean(
    current.estado || current.categoria || current.responsable || current.revisar,
  )

  return (
    <Form action="/admin" className="flex flex-wrap items-end gap-3 rounded-2xl p-3 glass">
      <FilterSelect
        name="estado"
        label="Estado"
        options={statusOptions}
        value={current.estado}
        onChange={submitOnChange}
      />
      <FilterSelect
        name="categoria"
        label="Categoría"
        options={categories}
        value={current.categoria}
        onChange={submitOnChange}
      />
      <FilterSelect
        name="responsable"
        label="Responsable"
        options={owners}
        value={current.responsable}
        onChange={submitOnChange}
      />
      <noscript>
        <button type="submit" className={buttonSecondary}>
          Filtrar
        </button>
      </noscript>
      {hasFilters && (
        <Link
          href="/admin"
          className="py-2 text-sm font-medium text-brand-700 underline-offset-4 hover:underline"
        >
          Quitar filtros
        </Link>
      )}
    </Form>
  )
}

function FilterSelect({
  name,
  label,
  options,
  value,
  onChange,
}: {
  name: string
  label: string
  options: Option[]
  value: string | undefined
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void
}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-brand-900/60">
      {label}
      <select
        // key: si cambia la URL (p. ej. «Quitar filtros»), el select se reinicia.
        key={value ?? ''}
        name={name}
        defaultValue={value ?? ''}
        onChange={onChange}
        className={`${selectClass} min-w-40 font-normal`}
      >
        <option value="">Todos</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}
