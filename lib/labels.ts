import { LOW_CONFIDENCE_THRESHOLD } from './classifier/schema'
import type { Database } from './db/types'

/**
 * Textos y formatos que se muestran en la interfaz. Sin `server-only`:
 * los usan tanto los Server Components como los formularios del cliente.
 */

export type TicketStatus = Database['public']['Enums']['ticket_status']
export type ClassificationState = Database['public']['Enums']['classification_state']
export type TicketEventType = Database['public']['Enums']['ticket_event_type']

export const STATUSES: readonly TicketStatus[] = [
  'nuevo',
  'en_curso',
  'esperando_cliente',
  'resuelto',
]

export const STATUS_LABELS: Record<TicketStatus, string> = {
  nuevo: 'Nuevo',
  en_curso: 'En curso',
  esperando_cliente: 'Esperando al cliente',
  resuelto: 'Resuelto',
}

/** Valor del filtro de estado para los tickets que el modelo no pudo clasificar. */
export const UNCLASSIFIED_FILTER = 'sin_clasificar'

export const EVENT_LABELS: Record<TicketEventType, string> = {
  created: 'Ticket creado',
  classified: 'Clasificado por el modelo',
  classification_failed: 'No se pudo clasificar',
  category_changed: 'Categoría cambiada',
  status_changed: 'Estado cambiado',
}

export function isStatus(value: string): value is TicketStatus {
  return (STATUSES as readonly string[]).includes(value)
}

export function isLowConfidence(confidence: number | null): boolean {
  return confidence !== null && confidence < LOW_CONFIDENCE_THRESHOLD
}

export function formatConfidence(confidence: number | null): string {
  return confidence === null ? '—' : `${Math.round(confidence * 100)} %`
}

// La hora se muestra siempre en horario de Madrid, sea cual sea la zona del servidor.
const dateFormat = new Intl.DateTimeFormat('es-ES', {
  timeZone: 'Europe/Madrid',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso))
}
