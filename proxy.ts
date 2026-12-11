import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

import { supabasePublicConfig } from '@/lib/db/config'

const PUBLIC_PATHS = ['/login']

/**
 * Se ejecuta antes de cada página:
 *   1. Refresca la sesión de Supabase y reescribe sus cookies si hace falta.
 *   2. Comprobación optimista: sin sesión, a /login; con sesión, fuera de /login.
 *
 * No es la única defensa: cada página vuelve a comprobar el usuario y su rol
 * (lib/auth.ts) y la base de datos aplica RLS a todas las consultas.
 */
export async function proxy(request: NextRequest) {
  const { url, anonKey } = supabasePublicConfig()
  let response = NextResponse.next({ request })

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        )
        // Cabeceras anti-caché: una CDN nunca debe servir la sesión de un usuario a otro.
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value))
      },
    },
  })

  // getClaims() valida el JWT; no hay que fiarse solo de que exista la cookie.
  const { data } = await supabase.auth.getClaims()
  const isLoggedIn = Boolean(data?.claims.sub)
  const { pathname } = request.nextUrl
  const isPublic = PUBLIC_PATHS.some((path) => pathname.startsWith(path))

  if (!isLoggedIn && !isPublic) return redirectKeepingCookies(request, response, '/login')
  if (isLoggedIn && isPublic) return redirectKeepingCookies(request, response, '/')

  return response
}

function redirectKeepingCookies(request: NextRequest, response: NextResponse, path: string) {
  const redirect = NextResponse.redirect(new URL(path, request.url))
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
  return redirect
}

export const config = {
  matcher: [
    // Todo salvo estáticos, imágenes y los endpoints de cron (llevan su propio secreto).
    '/((?!_next/static|_next/image|favicon.ico|api/cron|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
