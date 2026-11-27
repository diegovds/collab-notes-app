/**
 * `npm run db:seed`: apaga todos os dados do app e grava o cenário de
 * desenvolvimento (src/db/seed). Pode rodar quantas vezes quiser: sempre
 * volta ao mesmo estado. Nunca roda com NODE_ENV=production.
 */
import { env } from '../config/env.js'
import { pool } from '../db/client.js'
import { runSeed } from '../db/seed/index.js'

if (env.NODE_ENV === 'production') {
  console.error(
    'O seed apaga todos os dados: não roda com NODE_ENV=production.',
  )
  process.exit(1)
}

try {
  console.log('Apagando os dados e gravando o seed...')
  const summary = await runSeed()
  const { counts } = summary

  console.log(
    `\nPronto: ${counts.users} contas, ${counts.workspaces} workspaces, ${counts.members} participações, ${counts.pages} páginas (${counts.archivedPages} na lixeira), ${counts.snapshots} versões e ${counts.shareLinks} links.`,
  )

  console.log(`\nContas (senha de todas: ${summary.password})`)
  for (const user of summary.users) {
    console.log(`  ${user.email.padEnd(22)} ${user.name}`)
  }

  console.log('\nWorkspaces')
  for (const workspace of summary.workspaces) {
    console.log(
      `  ${workspace.name.padEnd(16)} ${workspace.members} membros, ${workspace.pages} páginas`,
    )
  }

  // O token só existe agora: o banco guarda o hash
  console.log('\nLinks de compartilhamento')
  for (const link of summary.shareLinks) {
    console.log(`  ${link.page} (${link.label})`)
    console.log(`    ${env.WEB_URL}/share/${link.token}`)
  }

  console.log(
    '\nSe a API estiver rodando, reinicie-a: páginas abertas antes do seed ficam na memória do collab.',
  )
} catch (error) {
  console.error('Erro ao rodar o seed:', error)
  process.exitCode = 1
} finally {
  await pool.end()
}
