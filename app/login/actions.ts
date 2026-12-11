'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'

import { homePathFor } from '@/lib/auth'
import { createServerSupabase } from '@/lib/db/server'

export type SignInState = { error: string; email: string } | undefined

const credentialsSchema = z.object({
  email: z.email('Escribe un email válido'),
  password: z.string().min(1, 'Escribe la contraseña'),
})

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get('email') ?? '').trim()
  const parsed = credentialsSchema.safeParse({ email, password: formData.get('password') })
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Datos no válidos', email }
  }

  const supabase = await createServerSupabase()
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data)
  // Mensaje genérico: no revelamos si el email existe.
  if (error || !data.user) return { error: 'Email o contraseña incorrectos', email }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .single()
  if (!profile) {
    await supabase.auth.signOut()
    return { error: 'Tu usuario no tiene perfil en la aplicación', email }
  }

  redirect(homePathFor(profile.role))
}

export async function signOut() {
  const supabase = await createServerSupabase()
  await supabase.auth.signOut()
  redirect('/login')
}
