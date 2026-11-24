import { assertPageRole, assertWorkspaceRole } from '../../lib/access.js'
import { AppError } from '../../lib/app-error.js'
import * as docManager from '../collab/doc-manager.js'
import * as repository from './pages.repository.js'
import type { CreatePageInput, UpdatePageInput } from './pages.schema.js'

type Transaction = Parameters<Parameters<typeof repository.withTreeLock>[1]>[0]

async function assertValidParent(
  parentId: string,
  workspaceId: string,
  tx: Transaction,
) {
  const parent = await repository.findById(parentId, tx)
  // Fora do documento: página arquivada também não pode ser pai
  if (!parent || parent.workspaceId !== workspaceId || parent.archivedAt) {
    throw new AppError(400, 'Página pai inválida')
  }
}

export async function list(userId: string, workspaceId: string) {
  await assertWorkspaceRole(workspaceId, userId, 'viewer')
  return repository.listByWorkspace(workspaceId)
}

export async function listArchived(userId: string, workspaceId: string) {
  await assertWorkspaceRole(workspaceId, userId, 'viewer')
  return repository.listArchivedByWorkspace(workspaceId)
}

export async function getById(userId: string, id: string) {
  await assertPageRole(id, userId, 'viewer')
  const page = await repository.findById(id)
  if (!page) throw new AppError(404, 'Página não encontrada')
  return page
}

export async function create(
  userId: string,
  workspaceId: string,
  data: CreatePageInput,
) {
  await assertWorkspaceRole(workspaceId, userId, 'editor')
  return repository.withTreeLock(workspaceId, async (tx) => {
    if (data.parentId) await assertValidParent(data.parentId, workspaceId, tx)
    return repository.create({ ...data, workspaceId, createdBy: userId }, tx)
  })
}

export async function update(
  userId: string,
  id: string,
  data: UpdatePageInput,
) {
  const { workspaceId } = await assertPageRole(id, userId, 'editor')
  return repository.withTreeLock(workspaceId, async (tx) => {
    const current = await repository.findById(id, tx)
    if (!current) throw new AppError(404, 'Página não encontrada')
    // Fora do documento: página na lixeira precisa ser restaurada antes
    if (current.archivedAt) {
      throw new AppError(400, 'Página arquivada: restaure antes de editar')
    }

    if (data.parentId) {
      if (data.parentId === id) {
        throw new AppError(400, 'Uma página não pode ser filha de si mesma')
      }
      // Fora do documento (era um TODO): mover para dentro de uma descendente
      // criaria um ciclo e a subárvore sumiria da árvore
      if (await repository.isInSubtree(id, data.parentId, tx)) {
        throw new AppError(
          400,
          'Uma página não pode ser movida para dentro de uma descendente',
        )
      }
      await assertValidParent(data.parentId, workspaceId, tx)
    }

    const page = await repository.update(id, data, tx)
    if (!page) throw new AppError(404, 'Página não encontrada')
    return page
  })
}

export async function archive(userId: string, id: string) {
  const { workspaceId } = await assertPageRole(id, userId, 'editor')
  const archivedIds = await repository.withTreeLock(workspaceId, (tx) =>
    repository.archive(id, tx),
  )
  // Fora do documento: quem está com a página aberta para de poder editar
  await docManager.setReadOnly(archivedIds, true)
}

/** Idempotente: restaurar uma página que não está arquivada só a devolve. */
export async function restore(userId: string, id: string) {
  const { workspaceId } = await assertPageRole(id, userId, 'editor')
  const { page, restoredIds } = await repository.withTreeLock(
    workspaceId,
    (tx) => repository.restore(id, tx),
  )
  if (!page) throw new AppError(404, 'Página não encontrada')
  await docManager.setReadOnly(restoredIds, false)
  return page
}
