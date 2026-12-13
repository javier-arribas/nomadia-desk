import Link from 'next/link'

import { signOut } from '@/app/login/actions'
import type { CurrentUser } from '@/lib/auth'

import { Logo } from './logo'
import { NavLinks, type NavLink } from './nav-links'

const ADMIN_LINKS: NavLink[] = [
  { href: '/admin', label: 'Tickets' },
  { href: '/admin/nuevo', label: 'Nuevo ticket' },
  { href: '/admin/aciertos', label: 'Aciertos' },
]
const OWNER_LINKS: NavLink[] = [{ href: '/tablero', label: 'Mi tablero' }]

function initialsOf(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

/** Barra de vidrio flotante: se separa de los bordes y deja ver el fondo al hacer scroll. */
function HeaderFrame({ children }: { children: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-20 px-4 pt-4 sm:px-6">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-2xl px-4 py-2.5 glass">
        {children}
      </div>
    </header>
  )
}

export function AppHeader({ user }: { user: CurrentUser }) {
  const isAdmin = user.role === 'admin'

  return (
    <HeaderFrame>
      <Link href={isAdmin ? '/admin' : '/tablero'} aria-label="Nomadia, ir al inicio">
        <Logo />
      </Link>
      {/* En móvil la navegación baja a su propia fila; desde sm va junto al logo. */}
      <div className="order-last w-full sm:order-none sm:w-auto sm:flex-1">
        <NavLinks links={isAdmin ? ADMIN_LINKS : OWNER_LINKS} />
      </div>
      <div className="flex items-center gap-3 text-sm">
        <span className="hidden text-right leading-tight sm:block">
          <span className="block font-medium">{user.fullName}</span>
          <span className="block text-xs text-brand-900/55">{user.email}</span>
        </span>
        <span
          aria-hidden
          className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-800 text-xs font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.35)]"
        >
          {initialsOf(user.fullName)}
        </span>
        <form action={signOut}>
          <button
            type="submit"
            className="rounded-xl px-3 py-1.5 text-sm font-medium text-brand-900/70 transition hover:bg-white/70 hover:text-brand-950"
          >
            Salir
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
      <div className="h-9 w-48 animate-pulse rounded-xl bg-white/60" aria-hidden />
    </HeaderFrame>
  )
}

/** Esqueleto de carga de una página: se ve al instante mientras llega el contenido. */
export function PageSkeleton() {
  return (
    <>
      <AppHeaderSkeleton />
      <main
        className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6"
        aria-busy="true"
        aria-label="Cargando"
      >
        <div className="h-9 w-64 animate-pulse rounded-xl bg-white/60" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl glass" />
          ))}
        </div>
        <div className="h-96 animate-pulse rounded-3xl glass" />
      </main>
    </>
  )
}
