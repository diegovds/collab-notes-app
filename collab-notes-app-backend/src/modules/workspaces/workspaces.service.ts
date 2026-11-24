import { assertWorkspaceRole } from '../../lib/access.js'
import { AppError } from '../../lib/app-error.js'
import * as docManager from '../collab/doc-manager.js'
import * as events from '../events/events.hub.js'
import * as repository from './workspaces.repository.js'
import type {
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
} from './workspaces.schema.js'

export function list(userId: string) {
  return repository.listByUser(userId)
}

export async function create(userId: string, data: CreateWorkspaceInput) {
  const workspace = await repository.createWithOwner({
    ...data,
    ownerId: userId,
  })
  return { ...workspace, role: 'owner' as const }
}

export async function update(
  userId: string,
  id: string,
  data: UpdateWorkspaceInput,
) {
  const role = await assertWorkspaceRole(id, userId, 'owner')
  const workspace = await repository.update(id, data)
  if (!workspace) throw new AppError(404, 'Workspace não encontrado')
  events.publish(id, {
    type: 'workspace.updated',
    actorId: userId,
    workspace: { id: workspace.id, name: workspace.name },
  })
  return { ...workspace, role }
}

export async function remove(userId: string, id: string) {
  await assertWorkspaceRole(id, userId, 'owner')
  await repository.remove(id)
  // Fora do documento: as páginas foram apagadas em cascata; os documentos
  // abertos são descartados sem gravar e as conexões fecham com 4404
  await docManager.discardDeleted()
  events.closeWorkspace(id, 4404, 'workspace deleted')
}
