'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { requireAdmin } from '@/lib/auth'
import { CATEGORY_IDS } from '@/lib/classifier/schema'
import { createAdminClient } from '@/lib/db/admin'
import { createServerSupabase } from '@/lib/db/server'
import {
  classifyTicket,
  createManualTicket,
  importEmailPool,
  retryUnclassifiedTickets,
} from '@/lib/tickets'

/**
 * Acciones del panel de administración.
 *
 * Una Server Action es un endpoint público, así que cada una empieza
 * comprobando que quien la llama es administrador (requireAdmin), aunque el
 * botón solo se muestre en /admin.
 *
 * - Cambiar la categoría usa la sesión del administrador: pasa por RLS y por el
 *   trigger, que reasigna el responsable y deja el cambio en el historial.
 * - Clasificar escribe campos que ningún usuario puede tocar (modelo, confianza…),
 *   así que usa el cliente de servidor después de la comprobación.
 */

export type ActionState = { ok: boolean; message: string } | undefined

const ticketIdSchema = z.uuid()

function revalidateTickets() {
  // Todas las vistas muestran tickets: se invalidan todas las rutas.
  revalidatePath('/', 'layout')
}

export async function importEmails(): Promise<ActionState> {
  await requireAdmin()
  try {
    const summary = await importEmailPool(createAdminClient())
    revalidateTickets()
    return {
      ok: summary.failed === 0,
      message:
        `${summary.inPool} correos en el origen · ${summary.inserted} nuevos · ` +
        `${summary.classified} clasificados · ${summary.failed} sin clasificar`,
    }
  } catch (error) {
    console.error('Error al importar los correos', error)
    return { ok: false, message: 'No se pudo completar la importación. Inténtalo de nuevo.' }
  }
}

export async function retryAllUnclassified(): Promise<ActionState> {
  await requireAdmin()
  try {
    const counts = await retryUnclassifiedTickets(createAdminClient())
    revalidateTickets()
    if (counts.classified + counts.failed === 0) {
      return { ok: true, message: 'No hay tickets sin clasificar.' }
    }
    return {
      ok: counts.failed === 0,
      message: `${counts.classified} clasificados · ${counts.failed} siguen sin clasificar`,
    }
  } catch (error) {
    console.error('Error al reintentar las clasificaciones', error)
    return { ok: false, message: 'No se pudo reintentar. Inténtalo de nuevo.' }
  }
}

export async function retryTicket(ticketId: string): Promise<ActionState> {
  await requireAdmin()
  const id = ticketIdSchema.safeParse(ticketId)
  if (!id.success) return { ok: false, message: 'Ticket no válido.' }

  try {
    const outcome = await classifyTicket(createAdminClient(), id.data)
    revalidateTickets()
    return outcome === 'failed'
      ? { ok: false, message: 'El modelo sigue sin responder. Prueba más tarde.' }
      : { ok: true, message: 'Ticket clasificado.' }
  } catch (error) {
    console.error('Error al reintentar la clasificación', error)
    return { ok: false, message: 'No se pudo reintentar. Inténtalo de nuevo.' }
  }
}

const changeCategorySchema = z.object({
  ticketId: z.uuid(),
  categoryId: z.enum(CATEGORY_IDS),
})

export async function changeCategory(
  ticketId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin()
  const parsed = changeCategorySchema.safeParse({
    ticketId,
    categoryId: formData.get('categoryId'),
  })
  if (!parsed.success) return { ok: false, message: 'Categoría no válida.' }

  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from('tickets')
    .update({ category_id: parsed.data.categoryId })
    .eq('id', parsed.data.ticketId)
    .select('id')
  if (error || data.length === 0) {
    if (error) console.error('Error al cambiar la categoría', error)
    return { ok: false, message: 'No se pudo cambiar la categoría.' }
  }

  revalidateTickets()
  return { ok: true, message: 'Categoría actualizada. El ticket pasa a su nuevo responsable.' }
}

const newTicketSchema = z.object({
  fromName: z.string().trim().min(1, 'Indica el nombre del remitente.').max(120),
  fromEmail: z.email('El email del remitente no es válido.'),
  subject: z.string().trim().min(1, 'Indica el asunto.').max(200),
  body: z.string().trim().min(1, 'Escribe el mensaje.').max(10_000),
})

export type NewTicketState =
  | {
      message: string
      fieldErrors?: Partial<Record<keyof z.infer<typeof newTicketSchema>, string>>
      values: Record<string, string>
    }
  | undefined

/**
 * Alta manual. No hay campo de categoría: el ticket sigue el mismo camino que
 * un correo (se guarda y luego lo clasifica el modelo). Si el modelo falla,
 * el ticket ya está guardado y queda como «Sin clasificar».
 */
export async function createTicket(
  _prev: NewTicketState,
  formData: FormData,
): Promise<NewTicketState> {
  const user = await requireAdmin()
  const values = {
    fromName: String(formData.get('fromName') ?? ''),
    fromEmail: String(formData.get('fromEmail') ?? '').trim(),
    subject: String(formData.get('subject') ?? ''),
    body: String(formData.get('body') ?? ''),
  }

  const parsed = newTicketSchema.safeParse(values)
  if (!parsed.success) {
    const fieldErrors: NonNullable<NewTicketState>['fieldErrors'] = {}
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as keyof typeof values
      fieldErrors[field] ??= issue.message
    }
    return { message: 'Revisa los campos marcados.', fieldErrors, values }
  }

  let number: number
  try {
    const ticket = await createManualTicket(createAdminClient(), {
      ...parsed.data,
      createdBy: user.id,
    })
    number = ticket.number
  } catch (error) {
    console.error('Error al crear el ticket', error)
    return { message: 'No se pudo crear el ticket. Inténtalo de nuevo.', values }
  }

  revalidateTickets()
  redirect(`/tickets/${number}`)
}
