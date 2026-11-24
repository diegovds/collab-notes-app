import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildApp } from '../../app.js'
import { db } from '../../db/client.js'
import {
  pages,
  users,
  workspaceMembers,
  workspaces,
} from '../../db/schema/index.js'
import type { WorkspaceRole } from '../../lib/access.js'

const app = buildApp()

// Usuário direto no banco + token assinado: mais rápido que registrar e logar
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

async function createWorkspace(
  headers: { authorization: string },
  name = 'Time',
) {
  const response = await app.inject({
    method: 'POST',
    url: '/workspaces',
    headers,
    payload: { name },
  })
  return response.json()
}

async function addMember(
  workspaceId: string,
  userId: string,
  role: WorkspaceRole,
) {
  await db.insert(workspaceMembers).values({ workspaceId, userId, role })
}

beforeAll(async () => {
  await app.ready()
})

afterAll(async () => {
  await app.close()
})

describe('POST /workspaces', () => {
  it('creates the workspace and adds the creator as owner', async () => {
    const { user, headers } = await createUser()
    const response = await app.inject({
      method: 'POST',
      url: '/workspaces',
      headers,
      payload: { name: 'Meu time' },
    })

    expect(response.statusCode).toBe(201)
    const body = response.json()
    expect(body).toMatchObject({
      name: 'Meu time',
      ownerId: user.id,
      role: 'owner',
    })

    const members = await db
      .select()
      .from(workspaceMembers)
      .where(eq(workspaceMembers.workspaceId, body.id))
    expect(members).toEqual([
      expect.objectContaining({ userId: user.id, role: 'owner' }),
    ])
  })

  it('rejects an empty name with 400', async () => {
    const { headers } = await createUser()
    const response = await app.inject({
      method: 'POST',
      url: '/workspaces',
      headers,
      payload: { name: '' },
    })

    expect(response.statusCode).toBe(400)
  })

  it('requires authentication', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/workspaces',
      payload: { name: 'Time' },
    })

    expect(response.statusCode).toBe(401)
  })
})

describe('GET /workspaces', () => {
  it('lists only the workspaces the user belongs to, with their role', async () => {
    const ana = await createUser()
    const bia = await createUser()
    const own = await createWorkspace(ana.headers, 'Da Ana')
    const shared = await createWorkspace(bia.headers, 'Da Bia')
    await createWorkspace(bia.headers, 'Privado da Bia')
    await addMember(shared.id, ana.user.id, 'viewer')

    const response = await app.inject({
      method: 'GET',
      url: '/workspaces',
      headers: ana.headers,
    })

    expect(response.statusCode).toBe(200)
    const list = response.json()
    expect(list).toHaveLength(2)
    expect(list).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: own.id, role: 'owner' }),
        expect.objectContaining({ id: shared.id, role: 'viewer' }),
      ]),
    )
  })
})

describe('PATCH /workspaces/:id', () => {
  it('lets the owner rename it', async () => {
    const { headers } = await createUser()
    const workspace = await createWorkspace(headers)

    const response = await app.inject({
      method: 'PATCH',
      url: `/workspaces/${workspace.id}`,
      headers,
      payload: { name: 'Novo nome' },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({ name: 'Novo nome', role: 'owner' })
  })

  it.each(['editor', 'viewer'] as const)(
    'rejects %s with 403',
    async (role) => {
      const owner = await createUser()
      const member = await createUser()
      const workspace = await createWorkspace(owner.headers)
      await addMember(workspace.id, member.user.id, role)

      const response = await app.inject({
        method: 'PATCH',
        url: `/workspaces/${workspace.id}`,
        headers: member.headers,
        payload: { name: 'Invasão' },
      })

      expect(response.statusCode).toBe(403)
    },
  )

  it('responds 404 to non-members', async () => {
    const owner = await createUser()
    const outsider = await createUser()
    const workspace = await createWorkspace(owner.headers)

    const response = await app.inject({
      method: 'PATCH',
      url: `/workspaces/${workspace.id}`,
      headers: outsider.headers,
      payload: { name: 'Invasão' },
    })

    expect(response.statusCode).toBe(404)
  })

  it('rejects a non-uuid id with 400', async () => {
    const { headers } = await createUser()
    const response = await app.inject({
      method: 'PATCH',
      url: '/workspaces/abc',
      headers,
      payload: { name: 'X' },
    })

    expect(response.statusCode).toBe(400)
  })
})

describe('DELETE /workspaces/:id', () => {
  it('lets the owner delete it, along with its pages and members', async () => {
    const owner = await createUser()
    const member = await createUser()
    const workspace = await createWorkspace(owner.headers)
    await addMember(workspace.id, member.user.id, 'editor')
    await db.insert(pages).values({ workspaceId: workspace.id })

    const response = await app.inject({
      method: 'DELETE',
      url: `/workspaces/${workspace.id}`,
      headers: owner.headers,
    })
    expect(response.statusCode).toBe(204)

    const [remainingPages, remainingMembers] = await Promise.all([
      db.select().from(pages).where(eq(pages.workspaceId, workspace.id)),
      db
        .select()
        .from(workspaceMembers)
        .where(eq(workspaceMembers.workspaceId, workspace.id)),
    ])
    expect(remainingPages).toHaveLength(0)
    expect(remainingMembers).toHaveLength(0)
  })

  it('rejects an editor with 403 and keeps the workspace', async () => {
    const owner = await createUser()
    const editor = await createUser()
    const workspace = await createWorkspace(owner.headers)
    await addMember(workspace.id, editor.user.id, 'editor')

    const response = await app.inject({
      method: 'DELETE',
      url: `/workspaces/${workspace.id}`,
      headers: editor.headers,
    })

    expect(response.statusCode).toBe(403)
    const [stillThere] = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, workspace.id))
    expect(stillThere).toBeDefined()
  })

  it('responds 404 for a nonexistent workspace', async () => {
    const { headers } = await createUser()
    const response = await app.inject({
      method: 'DELETE',
      url: `/workspaces/${randomUUID()}`,
      headers,
    })

    expect(response.statusCode).toBe(404)
  })
})
