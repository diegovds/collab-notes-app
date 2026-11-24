import type { FastifyBaseLogger } from 'fastify'
import * as persistence from './collab.persistence.js'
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

// Documentos abertos na memória entre as páginas indicadas (null = todos).
// Espera os que ainda estão carregando, para não perder nenhuma mudança.
async function openDocs(pageIds: Iterable<string> | null) {
  const wanted = pageIds ? new Set(pageIds) : null
  const entries = [...docs]
    .filter(([pageId]) => !wanted || wanted.has(pageId))
    .map(([, entry]) => entry)
  const results = await Promise.allSettled(entries)
  return results.flatMap((result) =>
    result.status === 'fulfilled' ? [result.value] : [],
  )
}

/**
 * Fora do documento: fecha as conexões de um usuário nas páginas indicadas
 * (as do workspace, ou todas com null).
 */
export async function disconnectUser(
  userId: string,
  pageIds: Iterable<string> | null,
  code: number,
  reason: string,
) {
  for (const shared of await openDocs(pageIds)) {
    shared.disconnectUser(userId, code, reason)
  }
}

/** Fora do documento: chamado ao arquivar (true) e restaurar (false). */
export async function setReadOnly(pageIds: Iterable<string>, value: boolean) {
  for (const shared of await openDocs(pageIds)) shared.setReadOnly(value)
}

/**
 * Fora do documento: descarta, sem gravar, os documentos abertos cujas
 * páginas foram apagadas (workspace excluído ou conta do dono excluída).
 */
export async function discardDeleted() {
  const existing = await persistence.existingPageIds([...docs.keys()])
  for (const [pageId, entry] of docs) {
    if (existing.has(pageId)) continue
    docs.delete(pageId)
    const timer = unloadTimers.get(pageId)
    if (timer) clearTimeout(timer)
    unloadTimers.delete(pageId)
    entry.then((shared) => shared.discard()).catch(() => {})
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
