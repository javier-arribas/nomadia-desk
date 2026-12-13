/**
 * Clases compartidas de botones y campos, para que todos los formularios
 * tengan el mismo aspecto y el mismo foco.
 */

export const inputClass =
  'w-full rounded-xl border border-white/80 bg-white/70 px-3.5 py-2.5 text-sm text-brand-950 shadow-[inset_0_1px_2px_rgb(16_42_56/0.06)] outline-none transition placeholder:text-brand-900/35 focus:border-brand-500 focus:bg-white focus:ring-4 focus:ring-brand-500/15 aria-invalid:border-red-400 aria-invalid:ring-red-400/15'

export const selectClass =
  'rounded-xl border border-white/80 bg-white/70 px-3 py-2 text-sm text-brand-950 shadow-[inset_0_1px_2px_rgb(16_42_56/0.06)] outline-none transition focus:border-brand-500 focus:bg-white focus:ring-4 focus:ring-brand-500/15'

export const buttonPrimary =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-brand-600 to-brand-800 px-4 py-2.5 text-sm font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_6px_16px_-6px_rgb(16_90_100/0.6)] transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60 disabled:hover:brightness-100'

export const buttonSecondary =
  'glass inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium text-brand-900 transition hover:bg-white/80 active:scale-[0.98] disabled:opacity-60'
