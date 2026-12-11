/**
 * Crea los cinco usuarios de demostración y asigna cada responsable a su categoría.
 *
 *   npm run seed:users
 *
 * Se puede ejecutar varias veces: si un usuario ya existe, actualiza su
 * contraseña, nombre y rol en lugar de duplicarlo.
 *
 * Usa la service role key, así que solo se ejecuta en local o en un entorno de confianza.
 */
import { createClient } from '@supabase/supabase-js'

import type { Database } from '../lib/db/types'

type Role = Database['public']['Enums']['user_role']

type DemoUser = {
  email: string
  fullName: string
  role: Role
  categoryId?: string
}

// Las credenciales de demostración son públicas (van en el README), como pide el enunciado.
const DEMO_PASSWORD = process.env.DEMO_USERS_PASSWORD ?? 'Nomadia2026!'

const DEMO_USERS: DemoUser[] = [
  { email: 'admin@nomadia.demo', fullName: 'Administración', role: 'admin' },
  { email: 'lucia@nomadia.demo', fullName: 'Lucía Ferrer', role: 'owner', categoryId: 'reservas' },
  { email: 'marc@nomadia.demo', fullName: 'Marc Oliver', role: 'owner', categoryId: 'facturacion' },
  {
    email: 'irene@nomadia.demo',
    fullName: 'Irene Salas',
    role: 'owner',
    categoryId: 'incidencias',
  },
  { email: 'dani@nomadia.demo', fullName: 'Dani Pons', role: 'owner', categoryId: 'tecnico' },
]

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Falta la variable de entorno ${name} (revisa .env.local)`)
  return value
}

const supabase = createClient<Database>(
  requireEnv('NEXT_PUBLIC_SUPABASE_URL'),
  requireEnv('SUPABASE_SERVICE_ROLE_KEY'),
  { auth: { autoRefreshToken: false, persistSession: false } },
)

async function findUserIdByEmail(email: string): Promise<string | undefined> {
  // Con cinco usuarios basta una página.
  const { data, error } = await supabase.auth.admin.listUsers({ perPage: 1000 })
  if (error) throw error
  return data.users.find((user) => user.email === email)?.id
}

async function upsertUser(user: DemoUser): Promise<string> {
  const attributes = {
    password: DEMO_PASSWORD,
    email_confirm: true,
    // El rol va en app_metadata: el usuario no puede modificarlo desde el cliente.
    app_metadata: { role: user.role },
    user_metadata: { full_name: user.fullName },
  }

  const existingId = await findUserIdByEmail(user.email)

  if (existingId) {
    const { error } = await supabase.auth.admin.updateUserById(existingId, attributes)
    if (error) throw error
    // El trigger solo crea el perfil al dar de alta el usuario: aquí lo sincronizamos.
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ full_name: user.fullName, role: user.role })
      .eq('id', existingId)
    if (profileError) throw profileError
    console.log(`  · ${user.email} ya existía: actualizado`)
    return existingId
  }

  const { data, error } = await supabase.auth.admin.createUser({ email: user.email, ...attributes })
  if (error) throw error
  console.log(`  · ${user.email} creado`)
  return data.user.id
}

async function assignCategoryOwner(categoryId: string, ownerId: string): Promise<void> {
  const { data, error } = await supabase
    .from('categories')
    .update({ owner_id: ownerId })
    .eq('id', categoryId)
    .select('id')
  if (error) throw error
  if (data.length === 0) throw new Error(`No existe la categoría «${categoryId}»`)
}

async function main() {
  console.log('Usuarios de demostración:')

  for (const user of DEMO_USERS) {
    const id = await upsertUser(user)
    if (user.categoryId) {
      await assignCategoryOwner(user.categoryId, id)
      console.log(`    responsable de «${user.categoryId}»`)
    }
  }

  console.log(`\nListo. Contraseña de todos los usuarios: ${DEMO_PASSWORD}`)
}

main().catch((error: unknown) => {
  console.error('\nError al crear los usuarios:', error instanceof Error ? error.message : error)
  process.exit(1)
})
