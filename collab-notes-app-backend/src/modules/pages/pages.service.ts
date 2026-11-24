import { assertPageRole, assertWorkspaceRole } from '../../lib/access.js'
import { AppError } from '../../lib/app-error.js'
import * as repository from './pages.repository.js'
import type { CreatePageInput, UpdatePageInput } from './pages.schema.js'

async function assertValidParent(parentId: string, workspaceId: string) {
  const parent = await repository.findById(parentId)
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
  if (data.parentId) await assertValidParent(data.parentId, workspaceId)
  return repository.create({ ...data, workspaceId, createdBy: userId })
}

export async function update(
  userId: string,
  id: string,
  data: UpdatePageInput,
) {
  const { workspaceId } = await assertPageRole(id, userId, 'editor')
  if (data.parentId) {
    if (data.parentId === id) {
      throw new AppError(400, 'Uma página não pode ser filha de si mesma')
    }
    // Fora do documento (era um TODO): mover para dentro de uma descendente
    // criaria um ciclo e a subárvore sumiria da árvore
    if (await repository.isInSubtree(id, data.parentId)) {
      throw new AppError(
        400,
        'Uma página não pode ser movida para dentro de uma descendente',
      )
    }
    await assertValidParent(data.parentId, workspaceId)
  }

  const page = await repository.update(id, data)
  if (!page) throw new AppError(404, 'Página não encontrada')
  return page
}

export async function archive(userId: string, id: string) {
  await assertPageRole(id, userId, 'editor')
  await repository.archive(id)
}

/** Idempotente: restaurar uma página que não está arquivada só a devolve. */
export async function restore(userId: string, id: string) {
  await assertPageRole(id, userId, 'editor')
  const page = await repository.restore(id)
  if (!page) throw new AppError(404, 'Página não encontrada')
  return page
}
