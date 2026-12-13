'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { requireUser } from '@/lib/auth'
import { createServerSupabase } from '@/lib/db/server'

export type StatusActionState = { ok: boolean; message: string } | undefined

const changeStatusSchema = z.object({
  ticketId: z.uuid(),
  status: z.enum(['nuevo', 'en_curso', 'esperando_cliente', 'resuelto']),
})

/**
 * Cambia el estado de un ticket con la sesión de quien lo pide.
 * No hace falta comprobar aquí si el ticket es suyo: RLS solo deja modificar
 * al responsable del ticket o al administrador, y los permisos de columna solo
 * permiten tocar `status` y `category_id`. El trigger lo apunta en el historial.
 */
export async function changeStatus(ticketId: string, status: string): Promise<StatusActionState> {
  await requireUser()
  const parsed = changeStatusSchema.safeParse({ ticketId, status })
  if (!parsed.success) return { ok: false, message: 'Estado no válido.' }

  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from('tickets')
    .update({ status: parsed.data.status })
    .eq('id', parsed.data.ticketId)
    .select('id')
  if (error || data.length === 0) {
    if (error) console.error('Error al cambiar el estado', error)
    return {
      ok: false,
      message: 'No se pudo mover el ticket. Recarga la página e inténtalo de nuevo.',
    }
  }

  revalidatePath('/', 'layout')
  return { ok: true, message: 'Estado actualizado.' }
}

/** Versión para formularios (selector de estado en el detalle del ticket). */
export async function changeStatusFromForm(
  ticketId: string,
  _prev: StatusActionState,
  formData: FormData,
): Promise<StatusActionState> {
  return changeStatus(ticketId, String(formData.get('status') ?? ''))
}
