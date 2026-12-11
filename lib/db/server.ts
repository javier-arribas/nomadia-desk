import 'server-only'

import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

import { supabasePublicConfig } from './config'
import type { Database } from './types'

/**
 * Cliente de Supabase con la sesión del usuario que hace la petición.
 * Todas las consultas pasan por RLS como ese usuario.
 * Hay que crear uno nuevo en cada petición.
 */
export async function createServerSupabase() {
  const { url, anonKey } = supabasePublicConfig()
  const cookieStore = await cookies()

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // Desde un Server Component no se pueden escribir cookies.
          // No pasa nada: proxy.ts ya refresca la sesión en cada petición.
        }
      },
    },
  })
}
