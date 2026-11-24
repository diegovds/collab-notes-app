import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { and, eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildApp } from '../../app.js'
import { db } from '../../db/client.js'
import { users, workspaceMembers } from '../../db/schema/index.js'
import type { WorkspaceRole } from '../../lib/access.js'

const app = buildApp()

type Headers = { authorization: string }

async function createUser() {
  const [user] = await db
    .insert(users)
    .values({
      name: 'Ana',
      email: `user-${randomUUID()}@teste.com`,
      password: 'x',
    })
    .returning()
  const token = app.jwt.sign({ sub: user.id, typ: 'access' })
  return { user, headers: { authorization: `Bearer ${token}` } }
}

async function createWorkspace(headers: Headers) {
  const response = await app.inject({
    method: 'POST',
    url: '/workspaces',
    headers,
    payload: { name: 'Time' },
  })
  return response.json() as { id: string }
}

function addMember(
  headers: Headers,
  workspaceId: string,
  email: string,
  role?: WorkspaceRole,
) {
  return app.inject({
    method: 'POST',
    url: `/workspaces/${workspaceId}/members`,
    headers,
    payload: { email, role },
  })
}

function changeRole(
  headers: Headers,
  workspaceId: string,
  userId: string,
  role: WorkspaceRole,
) {
  return app.inject({
    method: 'PATCH',
    url: `/workspaces/${workspaceId}/members/${userId}`,
    headers,
    payload: { role },
  })
}

function removeMember(headers: Headers, workspaceId: string, userId: string) {
  return app.inject({
    method: 'DELETE',
    url: `/workspaces/${workspaceId}/members/${userId}`,
    headers,
  })
}

// Workspace com um owner e um membro já adicionado com o papel pedido
async function setup(memberRole: WorkspaceRole = 'editor') {
  const owner = await createUser()
  const member = await createUser()
  const workspace = await createWorkspace(owner.headers)
  await addMember(owner.headers, workspace.id, member.user.email, memberRole)
  return { owner, member, workspaceId: workspace.id }
}

beforeAll(async () => {
  await app.ready()
})

afterAll(async () => {
  await app.close()
})

describe('GET /workspaces/:workspaceId/members', () => {
  it('lists members with name, email and role', async () => {
    const { owner, member, workspaceId } = await setup('viewer')

    const response = await app.inject({
      method: 'GET',
      url: `/workspaces/${workspaceId}/members`,
      headers: member.headers,
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual([
      expect.objectContaining({ userId: owner.user.id, role: 'owner' }),
      expect.objectContaining({
        userId: member.user.id,
        email: member.user.email,
        role: 'viewer',
      }),
    ])
  })

  it('responds 404 to non-members', async () => {
    const { workspaceId } = await setup()
    const outsider = await createUser()

    const response = await app.inject({
      method: 'GET',
      url: `/workspaces/${workspaceId}/members`,
      headers: outsider.headers,
    })

    expect(response.statusCode).toBe(404)
  })

  it('requires authentication', async () => {
    const { workspaceId } = await setup()
    const response = await app.inject({
      method: 'GET',
      url: `/workspaces/${workspaceId}/members`,
    })

    expect(response.statusCode).toBe(401)
  })
})

describe('POST /workspaces/:workspaceId/members', () => {
  it('finds the user by email regardless of case', async () => {
    const owner = await createUser()
    const guest = await createUser()
    const workspace = await createWorkspace(owner.headers)

    const response = await addMember(
      owner.headers,
      workspace.id,
      guest.user.email.toUpperCase(),
    )

    expect(response.statusCode).toBe(201)
    expect(response.json().userId).toBe(guest.user.id)
  })

  it('adds by email, with viewer as the default role', async () => {
    const owner = await createUser()
    const guest = await createUser()
    const workspace = await createWorkspace(owner.headers)

    const response = await addMember(
      owner.headers,
      workspace.id,
      guest.user.email,
    )

    expect(response.statusCode).toBe(201)
    expect(response.json()).toMatchObject({
      userId: guest.user.id,
      name: 'Ana',
      email: guest.user.email,
      role: 'viewer',
    })
  })

  it('responds 404 for an email without an account', async () => {
    const owner = await createUser()
    const workspace = await createWorkspace(owner.headers)

    const response = await addMember(
      owner.headers,
      workspace.id,
      `ninguem-${randomUUID()}@teste.com`,
    )

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ message: 'Usuário não encontrado' })
  })

  it('rejects an existing member with 409', async () => {
    const { owner, member, workspaceId } = await setup()
    const response = await addMember(
      owner.headers,
      workspaceId,
      member.user.email,
    )

    expect(response.statusCode).toBe(409)
  })

  it('rejects an invalid role with 400', async () => {
    const owner = await createUser()
    const guest = await createUser()
    const workspace = await createWorkspace(owner.headers)

    const response = await app.inject({
      method: 'POST',
      url: `/workspaces/${workspace.id}/members`,
      headers: owner.headers,
      payload: { email: guest.user.email, role: 'admin' },
    })

    expect(response.statusCode).toBe(400)
  })

  it('rejects an editor with 403', async () => {
    const { member: editor, workspaceId } = await setup('editor')
    const guest = await createUser()

    const response = await addMember(
      editor.headers,
      workspaceId,
      guest.user.email,
    )

    expect(response.statusCode).toBe(403)
  })
})

describe('PATCH /workspaces/:workspaceId/members/:userId', () => {
  it('lets the owner change the role', async () => {
    const { owner, member, workspaceId } = await setup('viewer')
    const response = await changeRole(
      owner.headers,
      workspaceId,
      member.user.id,
      'editor',
    )

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      userId: member.user.id,
      role: 'editor',
    })
  })

  it('does not allow demoting the last owner', async () => {
    const { owner, workspaceId } = await setup()
    const response = await changeRole(
      owner.headers,
      workspaceId,
      owner.user.id,
      'editor',
    )

    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({
      message: 'O workspace precisa ter pelo menos um owner',
    })
  })

  it('lets an owner step down when there is another owner', async () => {
    const { owner, member, workspaceId } = await setup('owner')
    const response = await changeRole(
      owner.headers,
      workspaceId,
      owner.user.id,
      'editor',
    )

    expect(response.statusCode).toBe(200)
    expect(response.json().role).toBe('editor')

    // O outro owner continua lá
    const [other] = await db
      .select()
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspaceId),
          eq(workspaceMembers.userId, member.user.id),
        ),
      )
    expect(other.role).toBe('owner')
  })

  it('never leaves the workspace without an owner, even with concurrent demotions', async () => {
    const { owner, member, workspaceId } = await setup('owner')

    // Simula outra requisição rebaixando o primeiro owner e segurando a
    // transação aberta. Enquanto ela não faz commit, a API tenta rebaixar o
    // segundo. Com o lock, a API espera o commit e vê que só sobrou um owner.
    // Sem o lock, ela leria dois owners e deixaria o workspace sem dono.
    const { pending } = await db.transaction(async (tx) => {
      await tx
        .update(workspaceMembers)
        .set({ role: 'editor' })
        .where(
          and(
            eq(workspaceMembers.workspaceId, workspaceId),
            eq(workspaceMembers.userId, owner.user.id),
          ),
        )
      const pending = changeRole(
        member.headers,
        workspaceId,
        member.user.id,
        'editor',
      )
      await sleep(300) // dá tempo da API chegar no SELECT ... FOR UPDATE
      return { pending } // dentro de um objeto para não esperar antes do commit
    })

    const response = await pending
    expect(response.statusCode).toBe(400)

    const owners = await db
      .select()
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspaceId),
          eq(workspaceMembers.role, 'owner'),
        ),
      )
    expect(owners).toHaveLength(1)
  })

  it('responds 404 for a user who is not a member', async () => {
    const { owner, workspaceId } = await setup()
    const response = await changeRole(
      owner.headers,
      workspaceId,
      randomUUID(),
      'editor',
    )

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ message: 'Membro não encontrado' })
  })

  it('rejects an editor with 403', async () => {
    const { owner, member: editor, workspaceId } = await setup('editor')
    const response = await changeRole(
      editor.headers,
      workspaceId,
      owner.user.id,
      'viewer',
    )

    expect(response.statusCode).toBe(403)
  })
})

describe('DELETE /workspaces/:workspaceId/members/:userId', () => {
  it('removes the member, who loses access', async () => {
    const { owner, member, workspaceId } = await setup('editor')

    const response = await removeMember(
      owner.headers,
      workspaceId,
      member.user.id,
    )
    expect(response.statusCode).toBe(204)

    const afterRemoval = await app.inject({
      method: 'GET',
      url: `/workspaces/${workspaceId}/members`,
      headers: member.headers,
    })
    expect(afterRemoval.statusCode).toBe(404)
  })

  it('does not allow removing the last owner', async () => {
    const { owner, workspaceId } = await setup()
    const response = await removeMember(
      owner.headers,
      workspaceId,
      owner.user.id,
    )

    expect(response.statusCode).toBe(400)
  })

  it('responds 404 for a user who is not a member', async () => {
    const { owner, workspaceId } = await setup()
    const response = await removeMember(
      owner.headers,
      workspaceId,
      randomUUID(),
    )

    expect(response.statusCode).toBe(404)
  })

  it('rejects a viewer with 403', async () => {
    const { owner, member: viewer, workspaceId } = await setup('viewer')
    const response = await removeMember(
      viewer.headers,
      workspaceId,
      owner.user.id,
    )

    expect(response.statusCode).toBe(403)
  })
})
