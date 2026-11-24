import { assertWorkspaceRole } from '../../lib/access.js'
import { AppError } from '../../lib/app-error.js'
import * as repository from './members.repository.js'
import type { AddMemberInput, UpdateMemberInput } from './members.schema.js'

const LAST_OWNER_MESSAGE = 'O workspace precisa ter pelo menos um owner'

export async function list(userId: string, workspaceId: string) {
  await assertWorkspaceRole(workspaceId, userId, 'viewer')
  return repository.listByWorkspace(workspaceId)
}

export async function add(
  userId: string,
  workspaceId: string,
  data: AddMemberInput,
) {
  await assertWorkspaceRole(workspaceId, userId, 'owner')

  const target = await repository.findUserByEmail(data.email)
  if (!target) throw new AppError(404, 'Usuário não encontrado')

  const existing = await repository.findMember(workspaceId, target.id)
  if (existing) throw new AppError(409, 'Usuário já é membro do workspace')

  await repository.add(workspaceId, target.id, data.role)
  return getMemberOrFail(workspaceId, target.id)
}

export async function updateRole(
  userId: string,
  workspaceId: string,
  targetUserId: string,
  data: UpdateMemberInput,
) {
  await assertWorkspaceRole(workspaceId, userId, 'owner')

  const result = await repository.updateRole(
    workspaceId,
    targetUserId,
    data.role,
  )
  if (result === 'last-owner') throw new AppError(400, LAST_OWNER_MESSAGE)
  if (!result) throw new AppError(404, 'Membro não encontrado')

  return getMemberOrFail(workspaceId, targetUserId)
}

export async function remove(
  userId: string,
  workspaceId: string,
  targetUserId: string,
) {
  await assertWorkspaceRole(workspaceId, userId, 'owner')

  const result = await repository.remove(workspaceId, targetUserId)
  if (result === 'last-owner') throw new AppError(400, LAST_OWNER_MESSAGE)
  if (!result) throw new AppError(404, 'Membro não encontrado')

  // TODO: quando o módulo collab existir, desconectar os WebSockets
  // abertos por targetUserId nas páginas deste workspace
}

async function getMemberOrFail(workspaceId: string, userId: string) {
  const member = await repository.findMember(workspaceId, userId)
  if (!member) throw new AppError(404, 'Membro não encontrado')
  return member
}
