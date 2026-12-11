import { z } from 'zod'

import rawEmails from '@/data/emails.json'

/**
 * Los 50 correos de partida. Se importan como módulo para que viajen dentro del
 * bundle de Vercel, sin depender de leer ficheros en tiempo de ejecución.
 * Se validan al cargarlos: si el fichero cambiara de forma, fallaría aquí.
 */
const poolEmailSchema = z.object({
  id: z.string().regex(/^MAIL-\d+$/),
  received_at: z.iso.datetime({ offset: true }),
  from_name: z.string().min(1),
  from_email: z.email(),
  subject: z.string().min(1),
  body: z.string().min(1),
})

export type PoolEmail = z.infer<typeof poolEmailSchema>

export function loadEmailPool(): PoolEmail[] {
  return z.array(poolEmailSchema).parse(rawEmails)
}
