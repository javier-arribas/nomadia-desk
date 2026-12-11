import 'server-only'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import type { Database } from './types'

export type AdminClient = SupabaseClient<Database>

/**
 * Cliente con la service role key: ignora RLS y puede escribir la clasificación.
 * Solo para el servidor (importación, clasificación, alta de tickets).
 * Las acciones de los usuarios usan su propia sesión, para que RLS se aplique.
 */
export function createAdminClient(): AdminClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceRoleKey) {
    throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY')
  }
  return createClient<Database>(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}
