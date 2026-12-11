import 'server-only'

import { google } from '@ai-sdk/google'
import { generateText, Output } from 'ai'

import {
  buildSystemPrompt,
  buildUserPrompt,
  PROMPT_VERSION,
  type CategoryDefinition,
  type EmailInput,
} from './prompt'
import { classificationSchema, type Classification } from './schema'

/**
 * Modelo principal y de respaldo. En el plan gratuito de Gemini un modelo puede
 * devolver 503 por saturación; entonces se prueba con el siguiente.
 * Se pueden cambiar con GEMINI_MODEL y GEMINI_FALLBACK_MODEL sin tocar el código.
 */
const DEFAULT_MODEL = 'gemini-3.5-flash-lite'
const DEFAULT_FALLBACK_MODEL = 'gemini-3.1-flash-lite'

const TIMEOUT_MS = 30_000
const MAX_RETRIES = 2

export type ClassifyResult =
  | {
      ok: true
      classification: Classification
      modelName: string
      promptVersion: string
    }
  | {
      ok: false
      error: string
      modelName: string
      promptVersion: string
    }

/**
 * Clasifica un correo con el LLM. Nunca lanza: si los modelos fallan, tardan
 * demasiado o devuelven algo que no cumple el esquema, devuelve { ok: false } para
 * que el ticket quede «Sin clasificar» y se pueda reintentar.
 */
export async function classifyEmail(
  email: EmailInput,
  categories: CategoryDefinition[],
): Promise<ClassifyResult> {
  const models = [
    process.env.GEMINI_MODEL || DEFAULT_MODEL,
    process.env.GEMINI_FALLBACK_MODEL || DEFAULT_FALLBACK_MODEL,
  ].filter((model, index, all) => all.indexOf(model) === index)

  const system = buildSystemPrompt(categories)
  const prompt = buildUserPrompt(email)
  const errors: string[] = []

  for (const modelName of models) {
    const result = await classifyWithModel(modelName, system, prompt)
    if (result.ok) return result
    errors.push(`${modelName}: ${result.error}`)
  }

  return {
    ok: false,
    error: errors.join(' | ').slice(0, 500),
    modelName: models.join(', '),
    promptVersion: PROMPT_VERSION,
  }
}

async function classifyWithModel(
  modelName: string,
  system: string,
  prompt: string,
): Promise<ClassifyResult> {
  const meta = { modelName, promptVersion: PROMPT_VERSION }

  try {
    const { output } = await generateText({
      model: google(modelName),
      system,
      prompt,
      output: Output.object({ schema: classificationSchema }),
      temperature: 0,
      maxRetries: MAX_RETRIES,
      timeout: TIMEOUT_MS,
    })

    // Segunda validación explícita: lo que no cumple el esquema no sale de aquí.
    const parsed = classificationSchema.safeParse(output)
    if (!parsed.success) {
      return { ok: false, error: `Respuesta fuera de esquema: ${parsed.error.message}`, ...meta }
    }

    return {
      ok: true,
      // La columna confidence guarda dos decimales.
      classification: {
        ...parsed.data,
        confidence: Math.round(parsed.data.confidence * 100) / 100,
      },
      ...meta,
    }
  } catch (error) {
    // Se guarda en la base de datos: suficiente para diagnosticar, sin volcar respuestas enteras.
    const message = error instanceof Error ? error.message : String(error)
    return { ok: false, error: message.slice(0, 300), ...meta }
  }
}
