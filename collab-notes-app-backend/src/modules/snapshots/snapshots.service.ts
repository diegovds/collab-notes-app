import * as Y from 'yjs'
import { assertPageRole } from '../../lib/access.js'
import { AppError } from '../../lib/app-error.js'
import { extractPlainText } from '../collab/shared-doc.js'
import * as pagesRepository from '../pages/pages.repository.js'
import * as repository from './snapshots.repository.js'

const RESTORED_SUFFIX = ' (restaurada)'
const TITLE_MAX = 255

export async function list(userId: string, pageId: string) {
  await assertPageRole(pageId, userId, 'viewer')
  return repository.listByPage(pageId)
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

  return pagesRepository.withTreeLock(workspaceId, async (tx) => {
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
    await repository.create(page.id, state, tx)
    return page
  })
}
