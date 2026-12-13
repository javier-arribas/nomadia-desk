import {
  formatConfidence,
  isLowConfidence,
  STATUS_LABELS,
  type ClassificationState,
  type TicketStatus,
} from '@/lib/labels'

const base =
  'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset'

const CATEGORY_STYLES: Record<string, string> = {
  reservas: 'bg-sky-50 text-sky-800 ring-sky-200',
  facturacion: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  incidencias: 'bg-orange-50 text-orange-800 ring-orange-200',
  tecnico: 'bg-violet-50 text-violet-800 ring-violet-200',
}

export function CategoryBadge({
  categoryId,
  name,
  state,
}: {
  categoryId: string | null
  name: string | undefined
  state: ClassificationState
}) {
  if (state !== 'classified' || !categoryId) {
    return (
      <span className={`${base} bg-red-50 text-red-800 ring-red-200`}>
        {state === 'pending' ? 'Pendiente' : 'Sin clasificar'}
      </span>
    )
  }
  return (
    <span className={`${base} ${CATEGORY_STYLES[categoryId] ?? 'bg-neutral-50 ring-neutral-200'}`}>
      {name ?? categoryId}
    </span>
  )
}

const STATUS_STYLES: Record<TicketStatus, string> = {
  nuevo: 'bg-blue-50 text-blue-800 ring-blue-200',
  en_curso: 'bg-amber-50 text-amber-800 ring-amber-200',
  esperando_cliente: 'bg-neutral-100 text-neutral-700 ring-neutral-300',
  resuelto: 'bg-green-50 text-green-800 ring-green-200',
}

export function StatusBadge({ status }: { status: TicketStatus }) {
  return <span className={`${base} ${STATUS_STYLES[status]}`}>{STATUS_LABELS[status]}</span>
}

/** Confianza del modelo; por debajo del umbral se marca para revisar. */
export function ConfidenceBadge({ confidence }: { confidence: number | null }) {
  if (confidence === null) return <span className="text-neutral-400">—</span>
  if (isLowConfidence(confidence)) {
    return (
      <span
        className={`${base} bg-amber-50 text-amber-800 ring-amber-300`}
        title="Confianza baja: conviene revisar la categoría"
      >
        {formatConfidence(confidence)} · Revisar
      </span>
    )
  }
  return <span className="text-neutral-600 tabular-nums">{formatConfidence(confidence)}</span>
}
