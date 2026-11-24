import { assertWorkspaceRole } from '../../lib/access.js'
import { AppError } from '../../lib/app-error.js'
import * as docManager from '../collab/doc-manager.js'
import * as events from '../events/events.hub.js'
import * as pagesRepository from '../pages/pages.repository.js'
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
  const member = await getMemberOrFail(workspaceId, target.id)
  events.publish(workspaceId, { type: 'member.added', actorId: userId, member })
  return member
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

  // Fora do documento: o papel vai no ticket, então a conexão aberta ainda
  // tem o papel antigo. 4401 faz o front pedir um ticket novo (papel novo).
  await disconnectFromWorkspace(workspaceId, targetUserId, 4401, 'role changed')

  const member = await getMemberOrFail(workspaceId, targetUserId)
  events.publish(workspaceId, {
    type: 'member.updated',
    actorId: userId,
    member,
  })
  return member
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

  // Quem saiu não pode continuar editando pelo WebSocket já aberto.
  // 4403: o front não deve tentar reconectar.
  await disconnectFromWorkspace(workspaceId, targetUserId, 4403, 'forbidden')
  // Fora do documento: o canal de eventos de quem saiu também fecha
  events.disconnectUser(targetUserId, workspaceId, 4403, 'forbidden')
  events.publish(workspaceId, {
    type: 'member.removed',
    actorId: userId,
    userId: targetUserId,
  })
}

async function disconnectFromWorkspace(
  workspaceId: string,
  userId: string,
  code: number,
  reason: string,
) {
  const pageIds = await pagesRepository.listIdsByWorkspace(workspaceId)
  await docManager.disconnectUser(userId, pageIds, code, reason)
}

async function getMemberOrFail(workspaceId: string, userId: string) {
  const member = await repository.findMember(workspaceId, userId)
  if (!member) throw new AppError(404, 'Membro não encontrado')
  return member
}
