import { isLowConfidence } from './labels'

/**
 * Aciertos del modelo: compara la categoría que propuso (model_category_id,
 * que no se puede modificar) con la que tiene el ticket ahora. Si el
 * administrador la corrigió, cuenta como fallo.
 *
 * Es una función pura para poder probarla sin base de datos.
 */

export type AccuracyInput = {
  id: string
  number: number
  subject: string
  category_id: string | null
  model_category_id: string | null
  confidence: number | null
}

export type AccuracyReport = {
  classified: number
  corrected: number
  /** Entre 0 y 1; null si aún no hay tickets clasificados. */
  accuracy: number | null
  /** Corregidos que ya estaban marcados con confianza baja («Revisar»). */
  correctedFlagged: number
  /** Marcados con confianza baja en total, corregidos o no. */
  flagged: number
  /** matrix[modelo][final] = número de tickets. */
  matrix: Map<string, Map<string, number>>
  /** Por categoría propuesta por el modelo: cuántas propuso y cuántas se mantuvieron. */
  byModelCategory: Map<string, { proposed: number; kept: number }>
  correctedTickets: AccuracyInput[]
}

export function computeAccuracy(tickets: AccuracyInput[], categoryIds: string[]): AccuracyReport {
  const matrix = new Map(categoryIds.map((id) => [id, new Map(categoryIds.map((c) => [c, 0]))]))
  const byModelCategory = new Map(categoryIds.map((id) => [id, { proposed: 0, kept: 0 }]))
  const correctedTickets: AccuracyInput[] = []
  let flagged = 0
  let correctedFlagged = 0
  let classified = 0

  for (const ticket of tickets) {
    const model = ticket.model_category_id
    const final = ticket.category_id
    if (!model || !final) continue
    classified += 1

    const row = matrix.get(model)
    if (row) row.set(final, (row.get(final) ?? 0) + 1)

    const stats = byModelCategory.get(model)
    const low = isLowConfidence(ticket.confidence)
    if (low) flagged += 1

    if (model === final) {
      if (stats) {
        stats.proposed += 1
        stats.kept += 1
      }
    } else {
      if (stats) stats.proposed += 1
      correctedTickets.push(ticket)
      if (low) correctedFlagged += 1
    }
  }

  const corrected = correctedTickets.length
  return {
    classified,
    corrected,
    accuracy: classified === 0 ? null : (classified - corrected) / classified,
    correctedFlagged,
    flagged,
    matrix,
    byModelCategory,
    correctedTickets,
  }
}
