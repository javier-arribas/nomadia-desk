import 'server-only'

import { LOW_CONFIDENCE_THRESHOLD } from './classifier/schema'
import { createServerSupabase } from './db/server'
import { isLowConfidence, isStatus, UNCLASSIFIED_FILTER, type TicketStatus } from './labels'

/**
 * Lecturas de tickets con la sesión del usuario. No filtran por responsable:
 * RLS ya devuelve solo lo que cada uno puede ver (el administrador, todo).
 */

export type Directory = {
  categories: { id: string; name: string; ownerId: string | null }[]
  people: Map<string, string>
}

/** Categorías y nombres de las personas, para mostrar etiquetas y filtros. */
export async function loadDirectory(): Promise<Directory> {
  const supabase = await createServerSupabase()
  const [categories, profiles] = await Promise.all([
    supabase.from('categories').select('id, name, owner_id').order('sort_order'),
    supabase.from('profiles').select('id, full_name'),
  ])
  if (categories.error) throw categories.error
  if (profiles.error) throw profiles.error

  return {
    categories: categories.data.map((c) => ({ id: c.id, name: c.name, ownerId: c.owner_id })),
    people: new Map(profiles.data.map((p) => [p.id, p.full_name])),
  }
}

export type TicketFilters = {
  estado?: string
  categoria?: string
  responsable?: string
  /** Solo los clasificados con confianza baja, para revisarlos. */
  revisar?: boolean
}

const LIST_COLUMNS =
  'id, number, subject, from_name, from_email, received_at, status, category_id, model_category_id, owner_id, confidence, classification_state'

export async function listTickets(filters: TicketFilters) {
  const supabase = await createServerSupabase()
  let query = supabase
    .from('tickets')
    .select(LIST_COLUMNS)
    .order('received_at', { ascending: false })

  if (filters.estado === UNCLASSIFIED_FILTER) {
    query = query.in('classification_state', ['pending', 'failed'])
  } else if (filters.estado && isStatus(filters.estado)) {
    query = query.eq('status', filters.estado)
  }
  if (filters.categoria) query = query.eq('category_id', filters.categoria)
  if (filters.responsable) query = query.eq('owner_id', filters.responsable)
  if (filters.revisar) query = query.lt('confidence', LOW_CONFIDENCE_THRESHOLD)

  const { data, error } = await query
  if (error) throw error
  return data
}

export type TicketListItem = Awaited<ReturnType<typeof listTickets>>[number]

export type TicketSummary = {
  total: number
  unclassified: number
  lowConfidence: number
  byStatus: Record<TicketStatus, number>
  /** Recuento por responsable (id, o null si no tiene) y estado. */
  byOwner: Map<string | null, Record<TicketStatus, number>>
}

/** Resumen de todos los tickets visibles, sin aplicar los filtros de la lista. */
export async function loadSummary(): Promise<TicketSummary> {
  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from('tickets')
    .select('status, owner_id, classification_state, confidence')
  if (error) throw error

  const emptyCounts = (): Record<TicketStatus, number> => ({
    nuevo: 0,
    en_curso: 0,
    esperando_cliente: 0,
    resuelto: 0,
  })

  const summary: TicketSummary = {
    total: data.length,
    unclassified: 0,
    lowConfidence: 0,
    byStatus: emptyCounts(),
    byOwner: new Map(),
  }

  for (const ticket of data) {
    summary.byStatus[ticket.status] += 1
    if (ticket.classification_state !== 'classified') summary.unclassified += 1
    if (isLowConfidence(ticket.confidence)) summary.lowConfidence += 1
    const ownerCounts = summary.byOwner.get(ticket.owner_id) ?? emptyCounts()
    ownerCounts[ticket.status] += 1
    summary.byOwner.set(ticket.owner_id, ownerCounts)
  }

  return summary
}

/**
 * Tickets clasificados con la categoría que propuso el modelo y la que tienen
 * ahora. Si no coinciden, el administrador la corrigió: es un fallo del modelo.
 */
export async function loadClassifiedForAccuracy() {
  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from('tickets')
    .select('id, number, subject, category_id, model_category_id, confidence')
    .eq('classification_state', 'classified')
    .not('model_category_id', 'is', null)
    .order('number')
  if (error) throw error
  return data
}

/** Un ticket con su historial, o null si no existe o el usuario no puede verlo. */
export async function getTicketByNumber(number: number) {
  const supabase = await createServerSupabase()
  const { data: ticket, error } = await supabase
    .from('tickets')
    .select('*')
    .eq('number', number)
    .maybeSingle()
  if (error) throw error
  if (!ticket) return null

  const { data: events, error: eventsError } = await supabase
    .from('ticket_events')
    .select('id, type, from_value, to_value, actor_id, created_at')
    .eq('ticket_id', ticket.id)
    .order('created_at')
    .order('id')
  if (eventsError) throw eventsError

  return { ticket, events }
}
