import Link from 'next/link'

import { signOut } from '@/app/login/actions'
import type { CurrentUser } from '@/lib/auth'

import { Logo } from './logo'
import { NavLinks, type NavLink } from './nav-links'

const ADMIN_LINKS: NavLink[] = [
  { href: '/admin', label: 'Tickets' },
  { href: '/admin/nuevo', label: 'Nuevo ticket' },
]
const OWNER_LINKS: NavLink[] = [{ href: '/tablero', label: 'Mi tablero' }]

function HeaderFrame({ children }: { children: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-10 border-b border-neutral-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-6 py-3">
        {children}
      </div>
    </header>
  )
}

export function AppHeader({ user }: { user: CurrentUser }) {
  const isAdmin = user.role === 'admin'

  return (
    <HeaderFrame>
      <div className="flex items-center gap-6">
        <Link href={isAdmin ? '/admin' : '/tablero'} aria-label="Nomadia, ir al inicio">
          <Logo />
        </Link>
        <NavLinks links={isAdmin ? ADMIN_LINKS : OWNER_LINKS} />
      </div>
      <div className="flex items-center gap-4 text-sm">
        <span className="text-right leading-tight">
          <span className="block font-medium">{user.fullName}</span>
          <span className="block text-xs text-neutral-500">{user.email}</span>
        </span>
        <form action={signOut}>
          <button
            type="submit"
            className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
          >
            Cerrar sesión
          </button>
        </form>
      </div>
    </HeaderFrame>
  )
}

export function AppHeaderSkeleton() {
  return (
    <HeaderFrame>
      <Logo />
      <div className="h-8 w-48 animate-pulse rounded-md bg-neutral-100" aria-hidden />
    </HeaderFrame>
  )
}

/** Esqueleto de carga de una página: se ve al instante mientras llega el contenido. */
export function PageSkeleton() {
  return (
    <>
      <AppHeaderSkeleton />
      <main
        className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-6"
        aria-busy="true"
        aria-label="Cargando"
      >
        <div className="h-7 w-56 animate-pulse rounded-md bg-neutral-200" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-lg bg-neutral-200/70" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-lg bg-neutral-200/70" />
      </main>
    </>
  )
}
