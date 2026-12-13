import { SplitFlap } from './split-flap'

/** Ejemplos inventados (no son correos del pool): explican el producto de un vistazo. */
const DEPARTURES = [
  { subject: 'CAMBIO FECHAS', team: 'RESERVAS', gate: 'LUCÍA' },
  { subject: 'COBRO DOBLE', team: 'FACTURACIÓN', gate: 'MARC' },
  { subject: 'OVERBOOKING', team: 'INCIDENCIAS', gate: 'IRENE' },
  { subject: 'ERROR 500 API', team: 'TÉCNICO', gate: 'DANI' },
  { subject: 'BONO PERDIDO', team: 'RESERVAS', gate: 'LUCÍA' },
]

/**
 * Panel de salidas: cada correo «sale» hacia el equipo que lo atiende.
 * Es la metáfora de toda la aplicación, en la pantalla de entrada.
 */
export function DeparturesBoard() {
  return (
    <figure className="w-full max-w-2xl rounded-2xl p-5 text-white glass-dark">
      <figcaption className="mb-4 flex items-center justify-between font-mono text-xs tracking-[0.2em] text-white/60 uppercase">
        <span className="flex items-center gap-2">
          <span className="size-1.5 animate-pulse rounded-full bg-sunset-400" aria-hidden />
          Salidas · Buzón de soporte
        </span>
        <span>Hoy</span>
      </figcaption>
      <table className="w-full border-separate border-spacing-y-1.5 text-left">
        <caption className="sr-only">
          Ejemplo: cada correo de soporte se asigna al equipo que debe atenderlo.
        </caption>
        <thead>
          <tr className="font-mono text-[0.65rem] tracking-[0.18em] text-white/45 uppercase">
            <th scope="col" className="pb-1 font-normal">
              Correo
            </th>
            <th scope="col" className="pb-1 font-normal">
              Destino
            </th>
            <th scope="col" className="pb-1 font-normal">
              Puerta
            </th>
          </tr>
        </thead>
        <tbody>
          {DEPARTURES.map((row, i) => (
            <tr key={row.subject}>
              <td className="pr-3">
                <SplitFlap value={row.subject} length={13} size="sm" delay={i * 180 + 60} />
              </td>
              <td className="pr-3">
                <SplitFlap
                  value={row.team}
                  length={11}
                  size="sm"
                  tone="accent"
                  delay={i * 180 + 120}
                />
              </td>
              <td>
                <SplitFlap value={row.gate} length={5} size="sm" delay={i * 180 + 160} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
