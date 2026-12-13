/**
 * Marca de Nomadia: una rosa de los vientos sobre una gota de mar con brillo.
 * Decorativa: el nombre va siempre al lado en texto.
 * Los ids del degradado son fijos: si hay varios logos, las definiciones son iguales.
 */
export function LogoMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="nomadia-sea" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="oklch(0.62 0.11 192)" />
          <stop offset="1" stopColor="oklch(0.36 0.07 205)" />
        </linearGradient>
        <linearGradient id="nomadia-shine" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="white" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="white" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#nomadia-sea)" />
      <rect width="32" height="32" rx="9" fill="url(#nomadia-shine)" />
      <circle
        cx="16"
        cy="16"
        r="9"
        fill="none"
        stroke="white"
        strokeOpacity="0.4"
        strokeWidth="1.2"
      />
      <path d="M16 6.5 19 16h-6z" fill="white" />
      <path d="M16 25.5 13 16h6z" fill="oklch(0.83 0.1 50)" />
    </svg>
  )
}

export function Logo({ subtitle = 'Mesa de soporte' }: { subtitle?: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="leading-tight">
        <span className="block text-[0.95rem] font-semibold tracking-tight">Nomadia</span>
        <span className="block text-xs text-brand-900/55">{subtitle}</span>
      </span>
    </span>
  )
}
