/**
 * Grava ou apaga versões (snapshots) de uma página direto no banco dos E2E,
 * com o código do próprio back-end. As versões de verdade nascem do collab
 * (a cada 200 edições ou quando a página sai da memória): esperar isso num
 * teste levaria minutos.
 *
 * Roda com o tsx do back-end, a partir da pasta dele (ver support/db.ts):
 *   add <pageId> <n>      grava n versões, uma a cada 3 h; imprime os ids
 *   del <snapshotId>      apaga uma versão
 */
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const backend = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../collab-notes-app-backend',
)
const load = (file: string) =>
  import(pathToFileURL(path.join(backend, file)).href)

const Y = await load('node_modules/yjs/dist/yjs.mjs')
const { db, pool } = await load('src/db/client.ts')
const { pageSnapshots } = await load('src/db/schema/index.ts')
const { buildDoc, h2, p } = await load('src/db/seed/blocks.ts')
const { eq } = await load('node_modules/drizzle-orm/index.js')

const [command, id, count] = process.argv.slice(2)
const HOUR = 3_600_000

if (command === 'add') {
  const total = Number(count)
  const now = Date.now()
  const rows = Array.from({ length: total }, (_, i) => {
    // i = 0 é a mais recente; uma a cada 3 h, para cair em dias diferentes
    const version = total - i
    const doc = buildDoc([
      h2(`Versão ${version}`),
      p(`Conteúdo da versão ${version}.`),
    ])
    return {
      pageId: id,
      state: Y.encodeStateAsUpdate(doc),
      createdAt: new Date(now - i * 3 * HOUR - 5 * 60_000),
    }
  })
  const inserted = await db
    .insert(pageSnapshots)
    .values(rows)
    .returning({ id: pageSnapshots.id })
  console.log(JSON.stringify(inserted.map((row: { id: string }) => row.id)))
} else if (command === 'del') {
  await db.delete(pageSnapshots).where(eq(pageSnapshots.id, id))
  console.log('[]')
} else {
  throw new Error(`Comando desconhecido: ${command}`)
}

await pool.end()
