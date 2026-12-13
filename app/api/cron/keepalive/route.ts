import { timingSafeEqual } from 'node:crypto'

import { createAdminClient } from '@/lib/db/admin'

/**
 * Mantiene activo el proyecto de Supabase.
 *
 * En el plan gratuito, Supabase pausa el proyecto tras 7 días sin actividad.
 * Vercel Cron llama a esta ruta una vez al día (vercel.json) con la cabecera
 * `Authorization: Bearer <CRON_SECRET>`; sin ese secreto responde 401.
 * proxy.ts excluye /api/cron, así que no pide sesión de usuario.
 */
export async function GET(request: Request) {
  if (!isAuthorized(request.headers.get('authorization'))) {
    return Response.json({ ok: false }, { status: 401 })
  }

  const { error } = await createAdminClient().from('categories').select('id').limit(1)
  if (error) {
    console.error('Keepalive: la consulta a Supabase ha fallado', error)
    return Response.json({ ok: false }, { status: 500 })
  }
  return Response.json({ ok: true })
}

function isAuthorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret || !header) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const received = Buffer.from(header)
  // Comparación en tiempo constante: no revela cuántos caracteres coinciden.
  return received.length === expected.length && timingSafeEqual(received, expected)
}
