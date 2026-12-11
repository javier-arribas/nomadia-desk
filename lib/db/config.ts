/**
 * URL y clave pública de Supabase. Son públicas (prefijo NEXT_PUBLIC_): la
 * protección de los datos la dan los permisos y las políticas RLS.
 */
export function supabasePublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) {
    throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY')
  }
  return { url, anonKey }
}
