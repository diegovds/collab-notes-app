/**
 * Páginas guardadas no navegador para editar sem rede (y-indexeddb, um banco
 * por página: `collab-notes:page:<id>`).
 *
 * - **Dono:** tudo o que está guardado é de uma pessoa só (`OWNER_KEY`).
 *   Antes de abrir um documento offline, `claimOfflinePages(userId)` confere:
 *   se o que está guardado é de outra pessoa (a sessão dela venceu e outra
 *   entrou no mesmo navegador), apaga tudo antes. Assim o conteúdo de uma
 *   pessoa não fica para a outra, e as edições pendentes de uma nunca são
 *   enviadas na sessão da outra.
 * - **Pendente:** página que recebeu edição sem estar sincronizada com o
 *   servidor; o que foi escrito ainda está só aqui. Ao sincronizar, deixa de
 *   ser pendente.
 * - **Sair** apaga tudo, e avisa antes se houver pendentes de quem sai.
 */

const DB_PREFIX = 'collab-notes:page:'
const PENDING_KEY = 'collab-notes:pending-pages'
const OWNER_KEY = 'collab-notes:offline-owner'

export const offlineDbName = (pageId: string) => `${DB_PREFIX}${pageId}`

function read(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {}
}

function readPending(): string[] {
  try {
    return JSON.parse(read(PENDING_KEY) ?? '[]')
  } catch {
    return []
  }
}

function writePending(ids: string[]) {
  write(PENDING_KEY, ids.length ? JSON.stringify(ids) : null)
}

export function markPending(pageId: string) {
  const ids = readPending()
  if (!ids.includes(pageId)) writePending([...ids, pageId])
}

export function clearPending(pageId: string) {
  const ids = readPending()
  if (ids.includes(pageId)) writePending(ids.filter((id) => id !== pageId))
}

/**
 * Há edições de `userId` feitas sem conexão que ainda não chegaram ao
 * servidor? As de outra pessoa (o que sobrou da sessão dela) não contam.
 */
export function hasPendingPages(userId: string | undefined) {
  return !!userId && read(OWNER_KEY) === userId && readPending().length > 0
}

let claiming: Promise<void> | null = null

/**
 * Torna `userId` o dono do que fica guardado. Se havia dados de outra
 * pessoa, apaga tudo antes (inclusive as pendências dela). Chamado antes de
 * abrir qualquer documento offline; chamadas juntas esperam a mesma limpeza.
 */
export function claimOfflinePages(userId: string) {
  claiming ??= (async () => {
    const owner = read(OWNER_KEY)
    if (owner && owner !== userId) await clearOfflinePages()
    write(OWNER_KEY, userId)
  })().finally(() => {
    claiming = null
  })
  return claiming
}

/**
 * Apaga do navegador todas as páginas guardadas para uso offline, as
 * pendências e o dono (ao sair da conta, ou quando outra pessoa entra).
 */
export async function clearOfflinePages() {
  writePending([])
  write(OWNER_KEY, null)
  if (typeof indexedDB === 'undefined' || !indexedDB.databases) return
  const databases = await indexedDB.databases().catch(() => [])
  await Promise.all(
    databases
      .filter((db) => db.name?.startsWith(DB_PREFIX))
      .map(
        (db) =>
          new Promise<void>((resolve) => {
            const request = indexedDB.deleteDatabase(db.name as string)
            // Resolve mesmo se falhar ou ficar bloqueado: sair não pode travar
            request.onsuccess =
              request.onerror =
              request.onblocked =
                () => resolve()
          }),
      ),
  )
}
