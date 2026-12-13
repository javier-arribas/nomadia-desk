'use client'

import { useEffect, useState } from 'react'

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÁÉÍÓÚÑ0123456789'
const TICK_MS = 55

function randomChar() {
  return ALPHABET[Math.floor(Math.random() * ALPHABET.length)] ?? 'A'
}

/**
 * Texto en «letras que giran», como un panel de salidas de aeropuerto.
 *
 * - En el servidor y sin JavaScript se ve directamente el valor final.
 * - Al montarse (y cada vez que cambia el valor) cada letra pasa por varias
 *   letras al azar antes de quedarse en la suya, de izquierda a derecha.
 * - Con «reducir movimiento» activado en el sistema no hay animación.
 * - Las casillas son decorativas (aria-hidden): los lectores de pantalla leen
 *   el valor real.
 */
export function SplitFlap({
  value,
  length,
  delay = 0,
  size = 'md',
  tone = 'default',
}: {
  value: string
  /** Número de casillas; el valor se rellena con espacios por la derecha. */
  length?: number
  /** Retraso en ms antes de empezar a girar (para escalonar filas). */
  delay?: number
  size?: 'sm' | 'md' | 'lg'
  tone?: 'default' | 'accent' | 'muted'
}) {
  const target = value.toUpperCase().padEnd(length ?? value.length, ' ')
  // Solo hay estado mientras las letras giran; el resto del tiempo se ve el valor.
  const [scramble, setScramble] = useState<string | null>(null)
  const shown = scramble ?? target

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    // Cada posición se asienta en un momento distinto: efecto de ola.
    const settleAt = [...target].map((_, i) => 3 + i * 1.2 + Math.random() * 5)
    let tick = 0
    let interval: ReturnType<typeof setInterval> | undefined

    const start = setTimeout(() => {
      interval = setInterval(() => {
        tick += 1
        const next = [...target]
          .map((char, i) => (char === ' ' || tick >= settleAt[i]! ? char : randomChar()))
          .join('')
        if (next === target) {
          clearInterval(interval)
          setScramble(null)
        } else {
          setScramble(next)
        }
      }, TICK_MS)
    }, delay)

    return () => {
      clearTimeout(start)
      if (interval) clearInterval(interval)
      setScramble(null)
    }
  }, [target, delay])

  const tile = {
    sm: 'h-6 w-[1.05rem] text-[0.8rem]',
    md: 'h-8 w-[1.35rem] text-base',
    lg: 'h-12 w-9 text-3xl',
  }[size]
  const ink = {
    default: 'text-flap-ink',
    accent: 'text-sunset-300',
    muted: 'text-white/55',
  }[tone]

  return (
    <span className="inline-flex gap-[2px]">
      <span className="sr-only">{value}</span>
      {[...shown].map((char, i) => (
        <span
          key={i}
          aria-hidden
          className={`relative inline-flex items-center justify-center overflow-hidden rounded-[3px] bg-flap font-mono font-medium shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_1px_1px_rgb(0_0_0/0.4)] [perspective:200px] ${tile} ${ink}`}
        >
          {/* La clave cambia con la letra: cada cambio vuelve a lanzar el giro. */}
          <span key={char} className="animate-flap">
            {char === ' ' ? ' ' : char}
          </span>
          {/* Línea central de la casilla, como en los paneles reales. */}
          <span className="absolute inset-x-0 top-1/2 h-px bg-black/45" />
        </span>
      ))}
    </span>
  )
}
