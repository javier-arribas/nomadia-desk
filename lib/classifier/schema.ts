import { z } from 'zod'

/**
 * Identificadores de las categorías. Coinciden con categories.id en la base de datos,
 * así que la respuesta del modelo se guarda tal cual, sin traducciones.
 */
export const CATEGORY_IDS = ['reservas', 'facturacion', 'incidencias', 'tecnico'] as const

export type CategoryId = (typeof CATEGORY_IDS)[number]

/**
 * Respuesta que se exige al modelo. El AI SDK la usa para pedir salida estructurada
 * y además la valida: si no cumple, la clasificación falla y no se guarda nada.
 * Las descripciones también llegan al modelo como parte del esquema.
 */
export const classificationSchema = z.object({
  category: z
    .enum(CATEGORY_IDS)
    .describe('Identificador de la única categoría que debe atender el correo.'),
  confidence: z
    .number()
    .min(0)
    .max(1)
    .describe('Seguridad en la decisión, de 0 a 1, según la escala indicada en las instrucciones.'),
  reason: z
    .string()
    .trim()
    .min(1)
    .max(240)
    .describe('Motivo breve en español, en una o dos frases, basado en el contenido del correo.'),
})

export type Classification = z.infer<typeof classificationSchema>

/**
 * Por debajo de este valor el ticket se considera de baja confianza y se señala al
 * administrador. Va ligado a la escala del prompt: 0,80 o menos significa que el
 * modelo ha visto otra categoría posible y ha tenido que desempatar.
 */
export const LOW_CONFIDENCE_THRESHOLD = 0.85
