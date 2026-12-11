import { signOut } from '@/app/login/actions'
import type { CurrentUser } from '@/lib/auth'

export function AppHeaderSkeleton() {
  return (
    <header className="flex items-center justify-between border-b border-neutral-200 bg-white px-6 py-3">
      <p className="text-sm font-semibold">Nomadia · Mesa de soporte</p>
      <div className="h-4 w-40 animate-pulse rounded bg-neutral-200" aria-hidden />
    </header>
  )
}

export function AppHeader({ user }: { user: CurrentUser }) {
  return (
    <header className="flex items-center justify-between border-b border-neutral-200 bg-white px-6 py-3">
      <p className="text-sm font-semibold">Nomadia · Mesa de soporte</p>
      <div className="flex items-center gap-4 text-sm">
        <span>
          {user.fullName}
          <span className="ml-2 text-neutral-500">
            {user.role === 'admin' ? 'Administración' : 'Responsable'}
          </span>
        </span>
        <form action={signOut}>
          <button type="submit" className="text-neutral-600 underline-offset-4 hover:underline">
            Cerrar sesión
          </button>
        </form>
      </div>
    </header>
  )
}
