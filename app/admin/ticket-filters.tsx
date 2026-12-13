'use client'

import Form from 'next/form'
import Link from 'next/link'
import type { ChangeEvent } from 'react'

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
  current: { estado?: string; categoria?: string; responsable?: string }
}) {
  // Con JavaScript, cada cambio aplica el filtro sin pulsar el botón.
  const submitOnChange = (event: ChangeEvent<HTMLSelectElement>) =>
    event.currentTarget.form?.requestSubmit()

  const statusOptions: Option[] = [
    ...STATUSES.map((status) => ({ value: status, label: STATUS_LABELS[status] })),
    { value: UNCLASSIFIED_FILTER, label: 'Sin clasificar' },
  ]
  const hasFilters = Boolean(current.estado || current.categoria || current.responsable)

  return (
    <Form action="/admin" className="flex flex-wrap items-end gap-3">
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
        <button type="submit" className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm">
          Filtrar
        </button>
      </noscript>
      {hasFilters && (
        <Link
          href="/admin"
          className="py-1.5 text-sm text-neutral-600 underline-offset-4 hover:underline"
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
    <label className="flex flex-col gap-1 text-xs font-medium text-neutral-600">
      {label}
      <select
        // key: si cambia la URL (p. ej. «Quitar filtros»), el select se reinicia.
        key={value ?? ''}
        name={name}
        defaultValue={value ?? ''}
        onChange={onChange}
        className="min-w-44 rounded-lg border border-neutral-300 bg-white px-2 py-1.5 text-sm font-normal text-neutral-900"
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
