import {
  formatConfidence,
  isLowConfidence,
  STATUS_LABELS,
  type ClassificationState,
  type TicketStatus,
} from '@/lib/labels'

const chip =
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap'

/** Color de cada equipo. Se repite en avatares, puntos y bordes para reconocerlo de un vistazo. */
export const CATEGORY_TONES: Record<string, { chip: string; dot: string; bar: string }> = {
  reservas: {
    chip: 'bg-sky-50/80 text-sky-800 ring-sky-200',
    dot: 'bg-sky-500',
    bar: 'from-sky-400 to-sky-600',
  },
  facturacion: {
    chip: 'bg-emerald-50/80 text-emerald-800 ring-emerald-200',
    dot: 'bg-emerald-500',
    bar: 'from-emerald-400 to-emerald-600',
  },
  incidencias: {
    chip: 'bg-orange-50/80 text-orange-800 ring-orange-200',
    dot: 'bg-orange-500',
    bar: 'from-orange-400 to-orange-600',
  },
  tecnico: {
    chip: 'bg-violet-50/80 text-violet-800 ring-violet-200',
    dot: 'bg-violet-500',
    bar: 'from-violet-400 to-violet-600',
  },
}

const NO_TONE = { chip: 'bg-white/70 text-brand-900 ring-brand-200', dot: 'bg-brand-400', bar: '' }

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
      <span className={`${chip} bg-red-50/90 text-red-800 ring-red-200`}>
        <span className="size-1.5 rounded-full bg-red-500" aria-hidden />
        {state === 'pending' ? 'Pendiente' : 'Sin clasificar'}
      </span>
    )
  }
  const tone = CATEGORY_TONES[categoryId] ?? NO_TONE
  return (
    <span className={`${chip} max-w-full ${tone.chip}`} title={name ?? categoryId}>
      <span className={`size-1.5 shrink-0 rounded-full ${tone.dot}`} aria-hidden />
      <span className="truncate">{name ?? categoryId}</span>
    </span>
  )
}

export const STATUS_DOT: Record<TicketStatus, string> = {
  nuevo: 'bg-sky-500',
  en_curso: 'bg-amber-500',
  esperando_cliente: 'bg-slate-400',
  resuelto: 'bg-emerald-500',
}

export function StatusBadge({ status }: { status: TicketStatus }) {
  return (
    <span className={`${chip} bg-white/70 text-brand-900 ring-brand-900/10`}>
      <span className={`size-1.5 rounded-full ${STATUS_DOT[status]}`} aria-hidden />
      {STATUS_LABELS[status]}
    </span>
  )
}

/**
 * Confianza del modelo como un anillo que se llena. Por debajo del umbral se
 * pinta en ámbar y dice «Revisar».
 */
export function ConfidenceBadge({
  confidence,
  showLabel = true,
}: {
  confidence: number | null
  showLabel?: boolean
}) {
  if (confidence === null) return <span className="text-brand-900/40">—</span>

  const low = isLowConfidence(confidence)
  const radius = 7
  const circumference = 2 * Math.PI * radius

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium tabular-nums ${
        low ? 'text-amber-700' : 'text-brand-900/70'
      }`}
      title={low ? 'Confianza baja: conviene revisar la categoría' : 'Confianza del modelo'}
    >
      <svg viewBox="0 0 18 18" className="size-[18px] -rotate-90" aria-hidden>
        <circle
          cx="9"
          cy="9"
          r={radius}
          fill="none"
          strokeWidth="2.5"
          className="stroke-brand-900/10"
        />
        <circle
          cx="9"
          cy="9"
          r={radius}
          fill="none"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={`${confidence * circumference} ${circumference}`}
          className={low ? 'stroke-amber-500' : 'stroke-brand-500'}
        />
      </svg>
      {formatConfidence(confidence)}
      {low && showLabel && (
        <span className="rounded-full bg-amber-100 px-1.5 py-px text-[0.65rem] font-semibold tracking-wide text-amber-800 uppercase">
          Revisar
        </span>
      )}
    </span>
  )
}
