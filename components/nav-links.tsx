'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export type NavLink = { href: string; label: string }

/** Enlaces de la cabecera. Marca la página actual (aria-current) para verla y para lectores de pantalla. */
export function NavLinks({ links }: { links: NavLink[] }) {
  const pathname = usePathname()

  return (
    <nav aria-label="Principal">
      <ul className="inline-flex items-center gap-1 rounded-xl bg-brand-900/[0.04] p-1">
        {links.map((link) => {
          const active = pathname === link.href
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`block rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? 'bg-white text-brand-900 shadow-[0_1px_2px_rgb(16_42_56/0.1),inset_0_1px_0_white]'
                    : 'text-brand-900/60 hover:text-brand-950'
                }`}
              >
                {link.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
