import * as Y from 'yjs'
import { z } from 'zod'
import { assertPageRole } from '../../lib/access.js'
import { AppError } from '../../lib/app-error.js'
import { countCharacters } from '../../lib/count-characters.js'
import { extractPlainText } from '../collab/shared-doc.js'
import * as events from '../events/events.hub.js'
import * as pagesRepository from '../pages/pages.repository.js'
import type { SnapshotCursor } from './snapshots.repository.js'
import * as repository from './snapshots.repository.js'
import type { ListSnapshotsQuery } from './snapshots.schema.js'

const RESTORED_SUFFIX = ' (restaurada)'
const TITLE_MAX = 255
const CLEANUP_BATCH = 1_000

// O cursor é opaco para o front: base64url de "<created_at>|<id>"
function encodeCursor(cursor: SnapshotCursor) {
  return Buffer.from(`${cursor.createdAt}|${cursor.id}`).toString('base64url')
}

const cursorSchema = z.object({
  createdAt: z.iso.datetime(),
  id: z.uuid(),
})

function decodeCursor(value: string): SnapshotCursor {
  const [createdAt, id] = Buffer.from(value, 'base64url').toString().split('|')
  const parsed = cursorSchema.safeParse({ createdAt, id })
  if (!parsed.success) throw new AppError(400, 'Cursor inválido')
  return parsed.data
}

export async function list(
  userId: string,
  pageId: string,
  { limit, cursor }: ListSnapshotsQuery,
) {
  await assertPageRole(pageId, userId, 'viewer')
  // Busca um a mais para saber se existe próxima página
  const rows = await repository.listByPage(
    pageId,
    limit + 1,
    cursor ? decodeCursor(cursor) : null,
  )
  const page = rows.slice(0, limit)
  const last = page.at(-1)
  return {
    items: page.map(({ cursorAt: _cursorAt, ...item }) => item),
    nextCursor:
      rows.length > limit && last
        ? encodeCursor({ createdAt: last.cursorAt, id: last.id })
        : null,
  }
}

/**
 * Fora do documento: conteúdo de uma versão, para a prévia em modo leitura.
 * O estado do Yjs vai em base64; o front aplica num Y.Doc e mostra no editor.
 */
export async function getById(
  userId: string,
  pageId: string,
  snapshotId: string,
) {
  await assertPageRole(pageId, userId, 'viewer')
  const snapshot = await repository.findById(snapshotId, pageId)
  if (!snapshot) throw new AppError(404, 'Snapshot não encontrado')
  return { ...snapshot, state: Buffer.from(snapshot.state).toString('base64') }
}

/**
 * Fora do documento: aplica a retenção escalonada (ver
 * repository.deleteOutsideRetention) em lotes, cada um numa transação curta.
 */
export async function cleanupOldSnapshots(now = new Date()) {
  let total = 0
  for (;;) {
    const deleted = await repository.deleteOutsideRetention(now, CLEANUP_BATCH)
    total += deleted
    if (deleted < CLEANUP_BATCH) return total
  }
}

/**
 * Num CRDT não dá para voltar no tempo substituindo o estado (os clientes
 * conectados mandariam as alterações de novo). No MVP, restaurar cria uma
 * página nova com o conteúdo do snapshot. Fora do documento: ela fica ao
 * lado da original (mesmo pai, ou a raiz se o pai estiver arquivado).
 */
export async function restore(
  userId: string,
  pageId: string,
  snapshotId: string,
) {
  const { workspaceId } = await assertPageRole(pageId, userId, 'editor')

  const state = await repository.findState(snapshotId, pageId)
  if (!state) throw new AppError(404, 'Snapshot não encontrado')

  const doc = new Y.Doc()
  Y.applyUpdate(doc, state)
  const plainText = extractPlainText(doc)
  doc.destroy()

  const restored = await pagesRepository.withTreeLock(
    workspaceId,
    async (tx) => {
      const original = await pagesRepository.findById(pageId, tx)
      if (!original) throw new AppError(404, 'Página não encontrada')

      const parent = original.parentId
        ? await pagesRepository.findById(original.parentId, tx)
        : null
      const parentId = parent && !parent.archivedAt ? parent.id : null

      const title =
        original.title.slice(0, TITLE_MAX - RESTORED_SUFFIX.length) +
        RESTORED_SUFFIX

      const page = await pagesRepository.create(
        {
          workspaceId,
          parentId,
          title,
          icon: original.icon,
          position: original.position,
          plainText,
          createdBy: userId,
        },
        tx,
      )
      // O conteúdo da página nova é o snapshot: o collab carrega daqui
      await repository.create(page.id, state, countCharacters(plainText), tx)
      return page
    },
  )
  // A cópia aparece na árvore de todo mundo
  events.publish(workspaceId, {
    type: 'page.created',
    actorId: userId,
    page: restored,
  })
  return restored
}
