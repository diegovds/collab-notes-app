import type { FastifyBaseLogger } from 'fastify'
import { SharedDoc } from './shared-doc.js'

const IDLE_UNLOAD_MS = 30_000

const docs = new Map<string, Promise<SharedDoc>>()
const unloadTimers = new Map<string, NodeJS.Timeout>()
const unloading = new Map<string, Promise<void>>()

export async function acquire(pageId: string, log: FastifyBaseLogger) {
  const timer = unloadTimers.get(pageId)
  if (timer) {
    clearTimeout(timer)
    unloadTimers.delete(pageId)
  }

  // Se a página está sendo salva e descarregada, espera terminar antes de
  // recarregar. Senão o novo doc seria lido sem as últimas alterações.
  await unloading.get(pageId)

  let entry = docs.get(pageId)
  if (!entry) {
    entry = SharedDoc.load(pageId, log).then((shared) => {
      shared.onIdle = () => scheduleUnload(pageId)
      return shared
    })
    docs.set(pageId, entry)
    entry.catch(() => docs.delete(pageId))
  }
  return entry
}

function scheduleUnload(pageId: string) {
  const timer = setTimeout(async () => {
    unloadTimers.delete(pageId)
    const entry = docs.get(pageId)
    if (!entry) return

    const shared = await entry
    if (shared.size > 0) return

    docs.delete(pageId)
    const task = shared.destroy().finally(() => unloading.delete(pageId))
    unloading.set(pageId, task)
    await task.catch(() => {}) // erro já registrado pelo SharedDoc
  }, IDLE_UNLOAD_MS)
  unloadTimers.set(pageId, timer)
}

/**
 * Fora do documento: fecha as conexões de um usuário nas páginas indicadas
 * (as do workspace). Só olha os documentos abertos na memória.
 */
export async function disconnectUser(
  userId: string,
  pageIds: Iterable<string>,
  code: number,
  reason: string,
) {
  const wanted = new Set(pageIds)
  const open = [...docs].filter(([pageId]) => wanted.has(pageId))
  const results = await Promise.allSettled(open.map(([, entry]) => entry))
  for (const result of results) {
    if (result.status === 'fulfilled') {
      result.value.disconnectUser(userId, code, reason)
    }
  }
}

/** Usado no desligamento do servidor: salva todas as páginas abertas. */
export async function closeAll() {
  for (const timer of unloadTimers.values()) clearTimeout(timer)
  unloadTimers.clear()

  const entries = [...docs.values()]
  docs.clear()
  await Promise.allSettled(
    entries.map(async (entry) => (await entry).destroy()),
  )
  await Promise.allSettled(unloading.values())
}
