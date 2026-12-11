import 'server-only'

import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { cache } from 'react'

import { createServerSupabase } from './db/server'
import type { Database } from './db/types'

export type UserRole = Database['public']['Enums']['user_role']

export type CurrentUser = {
  id: string
  email: string
  fullName: string
  role: UserRole
}

/**
 * Usuario de la sesión con su perfil, o null si no hay sesión.
 * cache() evita repetir la consulta si varias partes de la misma página la piden.
 * El rol se lee de profiles (no del cliente), así que no se puede falsificar.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // La sesión siempre se lee en cada petición, nunca en una precarga: Supabase
  // valida la caducidad del token con la hora actual (Date.now()).
  await connection()
  const supabase = await createServerSupabase()
  const { data } = await supabase.auth.getClaims()
  const userId = data?.claims.sub
  if (!userId) return null

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, email, full_name, role')
    .eq('id', userId)
    .single()
  if (!profile) return null

  return { id: profile.id, email: profile.email, fullName: profile.full_name, role: profile.role }
})

export function homePathFor(role: UserRole): string {
  return role === 'admin' ? '/admin' : '/tablero'
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  return user
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser()
  if (user.role !== 'admin') redirect(homePathFor(user.role))
  return user
}

export async function requireOwner(): Promise<CurrentUser> {
  const user = await requireUser()
  if (user.role !== 'owner') redirect(homePathFor(user.role))
  return user
}
