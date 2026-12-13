/** Marca de Nomadia: una rosa de los vientos sencilla. Decorativa: el texto va al lado. */
export function LogoMark({ className = 'size-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <rect width="32" height="32" rx="8" className="fill-brand-700" />
      <circle
        cx="16"
        cy="16"
        r="9"
        fill="none"
        stroke="white"
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />
      <path d="M16 6.5 19 16h-6z" fill="white" />
      <path d="M16 25.5 13 16h6z" fill="white" fillOpacity="0.55" />
    </svg>
  )
}

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <LogoMark />
      <span className="leading-tight">
        <span className="block text-sm font-semibold tracking-tight">Nomadia</span>
        <span className="block text-xs text-neutral-500">Mesa de soporte</span>
      </span>
    </span>
  )
}
