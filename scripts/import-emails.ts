/**
 * Importa los 50 correos de data/emails.json como tickets y los clasifica con el LLM.
 *
 *   npm run import
 *
 * Se puede repetir sin duplicar tickets: los ya importados se ignoran y solo se
 * vuelven a clasificar los que quedaron «Sin clasificar».
 */
import { createAdminClient } from '../lib/db/admin'
import { importEmailPool } from '../lib/tickets'

async function main() {
  console.log('Importando el pool de correos…')
  const summary = await importEmailPool(createAdminClient())
  console.log(`  Correos en el pool:   ${summary.inPool}`)
  console.log(`  Tickets nuevos:       ${summary.inserted}`)
  console.log(`  Clasificados ahora:   ${summary.classified}`)
  console.log(`  Sin clasificar:       ${summary.failed}`)
  if (summary.failed > 0) {
    console.log('\nVuelve a lanzar el comando más tarde para reintentar los que han fallado.')
  }
}

main().catch((error: unknown) => {
  console.error('\nError en la importación:', error instanceof Error ? error.message : error)
  process.exit(1)
})
