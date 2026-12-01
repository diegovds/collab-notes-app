import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { RawData, WebSocket } from 'ws'
import { buildApp } from '../../app.js'
import { db } from '../../db/client.js'
import {
  pageSnapshots,
  users,
  workspaceMembers,
} from '../../db/schema/index.js'
import type { WorkspaceRole } from '../../lib/access.js'
import { hashPassword } from '../../lib/hash.js'

const app = buildApp()

type Headers = { authorization: string }
type Event = { type: string; actorId: string; [key: string]: unknown }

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

// Workspace com owner e um membro com o papel pedido
async function setup(memberRole: WorkspaceRole = 'viewer') {
  const owner = await createUser()
  const member = await createUser()
  const response = await app.inject({
    method: 'POST',
    url: '/workspaces',
    headers: owner.headers,
    payload: { name: 'Time' },
  })
  const workspaceId = response.json().id as string
  await db
    .insert(workspaceMembers)
    .values({ workspaceId, userId: member.user.id, role: memberRole })
  return { owner, member, workspaceId }
}

function requestTicket(headers: Headers | undefined, workspaceId: string) {
  return app.inject({
    method: 'POST',
    url: `/workspaces/${workspaceId}/events/ticket`,
    headers,
  })
}

function connect(workspaceId: string, ticket: string) {
  return app.injectWS(`/workspaces/${workspaceId}/events?ticket=${ticket}`)
}

/** Abre o canal e guarda tudo que chegar. */
async function listen(headers: Headers, workspaceId: string) {
  const { ticket } = (await requestTicket(headers, workspaceId)).json()
  const socket = await connect(workspaceId, ticket)
  const events: Event[] = []
  socket.on('message', (data: RawData) =>
    events.push(JSON.parse(data.toString())),
  )
  await sleep(50) // espera a inscrição no hub
  return { socket, events }
}

async function waitFor(events: Event[], type: string) {
  await vi.waitFor(() =>
    expect(events.map((event) => event.type)).toContain(type),
  )
  return events.find((event) => event.type === type) as Event
}

function closeCode(socket: WebSocket) {
  return new Promise<number>((resolve) => socket.on('close', resolve))
}

function createPage(
  headers: Headers,
  workspaceId: string,
  payload: Record<string, unknown> = {},
) {
  return app.inject({
    method: 'POST',
    url: `/workspaces/${workspaceId}/pages`,
    headers,
    payload,
  })
}

beforeAll(async () => {
  await app.ready()
})

afterAll(async () => {
  await app.close()
})

describe('POST /workspaces/:workspaceId/events/ticket', () => {
  it('issues a ticket to any member, including viewers', async () => {
    const { member: viewer, workspaceId } = await setup('viewer')

    const response = await requestTicket(viewer.headers, workspaceId)

    expect(response.statusCode).toBe(200)
    expect(response.json().expiresIn).toBe(60)
    expect(app.jwt.decode(response.json().ticket)).toMatchObject({
      sub: viewer.user.id,
      typ: 'events',
      workspaceId,
    })
  })

  it('responds 404 to non-members', async () => {
    const { workspaceId } = await setup()
    const outsider = await createUser()

    const response = await requestTicket(outsider.headers, workspaceId)

    expect(response.statusCode).toBe(404)
  })

  it('requires authentication', async () => {
    const { workspaceId } = await setup()

    const response = await requestTicket(undefined, workspaceId)

    expect(response.statusCode).toBe(401)
  })
})

describe('WebSocket /workspaces/:workspaceId/events', () => {
  it('rejects an invalid ticket with code 4401', async () => {
    const { workspaceId } = await setup()
    const socket = await connect(workspaceId, 'ticket-falso')

    expect(await closeCode(socket)).toBe(4401)
  })

  it('rejects a collab ticket with code 4401', async () => {
    const { member, workspaceId } = await setup()
    const collabTicket = app.jwt.sign({
      sub: member.user.id,
      typ: 'collab',
      pageId: randomUUID(),
      role: 'viewer',
    })
    const socket = await connect(workspaceId, collabTicket)

    expect(await closeCode(socket)).toBe(4401)
  })

  it('rejects a ticket issued for another workspace with code 4401', async () => {
    const { member, workspaceId } = await setup()
    const other = await setup()
    const { ticket } = (await requestTicket(member.headers, workspaceId)).json()
    const socket = await connect(other.workspaceId, ticket)

    expect(await closeCode(socket)).toBe(4401)
  })

  it('rejects a still valid ticket of a removed member with code 4403', async () => {
    const { owner, member, workspaceId } = await setup()
    const { ticket } = (await requestTicket(member.headers, workspaceId)).json()
    await app.inject({
      method: 'DELETE',
      url: `/workspaces/${workspaceId}/members/${member.user.id}`,
      headers: owner.headers,
    })

    const socket = await connect(workspaceId, ticket)

    expect(await closeCode(socket)).toBe(4403)
  })

  it('rejects a still valid ticket of a deleted workspace with code 4404', async () => {
    const { owner, workspaceId } = await setup()
    const { ticket } = (await requestTicket(owner.headers, workspaceId)).json()
    await app.inject({
      method: 'DELETE',
      url: `/workspaces/${workspaceId}`,
      headers: owner.headers,
    })

    const socket = await connect(workspaceId, ticket)

    expect(await closeCode(socket)).toBe(4404)
  })
})

describe('page events', () => {
  it('announces a new page to the other members', async () => {
    const { owner, member, workspaceId } = await setup('viewer')
    const { socket, events } = await listen(member.headers, workspaceId)

    const created = await createPage(owner.headers, workspaceId, {
      title: 'Viagem',
    })

    const event = await waitFor(events, 'page.created')
    expect(event).toMatchObject({
      actorId: owner.user.id,
      page: { id: created.json().id, title: 'Viagem', workspaceId },
    })
    expect(event.page).not.toHaveProperty('plainText')
    socket.terminate()
  })

  it('announces renames and moves with the final state', async () => {
    const { owner, member, workspaceId } = await setup()
    const parent = (await createPage(owner.headers, workspaceId)).json()
    const child = (await createPage(owner.headers, workspaceId)).json()
    const { socket, events } = await listen(member.headers, workspaceId)

    await app.inject({
      method: 'PATCH',
      url: `/pages/${child.id}`,
      headers: owner.headers,
      payload: { title: 'Movida', parentId: parent.id, position: 2 },
    })

    const event = await waitFor(events, 'page.updated')
    expect(event.page).toMatchObject({
      id: child.id,
      title: 'Movida',
      parentId: parent.id,
      position: 2,
    })
    socket.terminate()
  })

  it('does not announce a rejected change', async () => {
    const { owner, member, workspaceId } = await setup()
    const page = (await createPage(owner.headers, workspaceId)).json()
    const { socket, events } = await listen(member.headers, workspaceId)

    const response = await app.inject({
      method: 'PATCH',
      url: `/pages/${page.id}`,
      headers: owner.headers,
      payload: { parentId: page.id },
    })
    await sleep(100)

    expect(response.statusCode).toBe(400)
    expect(events).toEqual([])
    socket.terminate()
  })

  it('announces archiving with every subpage', async () => {
    const { owner, member, workspaceId } = await setup()
    const parent = (await createPage(owner.headers, workspaceId)).json()
    const child = (
      await createPage(owner.headers, workspaceId, { parentId: parent.id })
    ).json()
    const { socket, events } = await listen(member.headers, workspaceId)

    await app.inject({
      method: 'DELETE',
      url: `/pages/${parent.id}`,
      headers: owner.headers,
    })

    const event = await waitFor(events, 'pages.archived')
    expect(new Set(event.pageIds as string[])).toEqual(
      new Set([parent.id, child.id]),
    )
    socket.terminate()
  })

  it('announces restored pages with their final parent', async () => {
    const { owner, member, workspaceId } = await setup()
    const parent = (await createPage(owner.headers, workspaceId)).json()
    const child = (
      await createPage(owner.headers, workspaceId, { parentId: parent.id })
    ).json()
    await app.inject({
      method: 'DELETE',
      url: `/pages/${child.id}`,
      headers: owner.headers,
    })
    await app.inject({
      method: 'DELETE',
      url: `/pages/${parent.id}`,
      headers: owner.headers,
    })
    const { socket, events } = await listen(member.headers, workspaceId)

    // O pai continua na lixeira: a filha volta para a raiz
    await app.inject({
      method: 'POST',
      url: `/pages/${child.id}/restore`,
      headers: owner.headers,
    })

    const event = await waitFor(events, 'pages.restored')
    expect(event.pages).toEqual([
      expect.objectContaining({
        id: child.id,
        parentId: null,
        archivedAt: null,
      }),
    ])
    socket.terminate()
  })

  it('announces the copy created by restoring a version', async () => {
    const { owner, member, workspaceId } = await setup()
    const page = (
      await createPage(owner.headers, workspaceId, { title: 'Viagem' })
    ).json()
    const [snapshot] = await db
      .insert(pageSnapshots)
      .values({ pageId: page.id, state: new Uint8Array([0, 0]) })
      .returning()
    const { socket, events } = await listen(member.headers, workspaceId)

    await app.inject({
      method: 'POST',
      url: `/pages/${page.id}/snapshots/${snapshot.id}/restore`,
      headers: owner.headers,
    })

    const event = await waitFor(events, 'page.created')
    expect(event.page).toMatchObject({ title: 'Viagem (restaurada)' })
    socket.terminate()
  })

  it('does not leak events to other workspaces', async () => {
    const { owner, workspaceId } = await setup()
    const other = await setup()
    const { socket, events } = await listen(
      other.owner.headers,
      other.workspaceId,
    )

    await createPage(owner.headers, workspaceId)
    await sleep(100)

    expect(events).toEqual([])
    socket.terminate()
  })
})

describe('member and workspace events', () => {
  it('announces added, updated and removed members', async () => {
    const { owner, member, workspaceId } = await setup('viewer')
    const guest = await createUser()
    const { socket, events } = await listen(member.headers, workspaceId)

    await app.inject({
      method: 'POST',
      url: `/workspaces/${workspaceId}/members`,
      headers: owner.headers,
      payload: { email: guest.user.email, role: 'editor' },
    })
    const added = await waitFor(events, 'member.added')
    expect(added.member).toMatchObject({
      userId: guest.user.id,
      role: 'editor',
    })

    await app.inject({
      method: 'PATCH',
      url: `/workspaces/${workspaceId}/members/${guest.user.id}`,
      headers: owner.headers,
      payload: { role: 'viewer' },
    })
    const updated = await waitFor(events, 'member.updated')
    expect(updated.member).toMatchObject({ role: 'viewer' })

    await app.inject({
      method: 'DELETE',
      url: `/workspaces/${workspaceId}/members/${guest.user.id}`,
      headers: owner.headers,
    })
    const removed = await waitFor(events, 'member.removed')
    expect(removed.userId).toBe(guest.user.id)
    socket.terminate()
  })

  it('closes the channel of a removed member with code 4403', async () => {
    const { owner, member, workspaceId } = await setup()
    const { socket } = await listen(member.headers, workspaceId)
    const closed = closeCode(socket)

    await app.inject({
      method: 'DELETE',
      url: `/workspaces/${workspaceId}/members/${member.user.id}`,
      headers: owner.headers,
    })

    expect(await closed).toBe(4403)
  })

  it('announces a renamed workspace', async () => {
    const { owner, member, workspaceId } = await setup()
    const { socket, events } = await listen(member.headers, workspaceId)

    await app.inject({
      method: 'PATCH',
      url: `/workspaces/${workspaceId}`,
      headers: owner.headers,
      payload: { name: 'Novo nome' },
    })

    const event = await waitFor(events, 'workspace.updated')
    expect(event.workspace).toEqual({ id: workspaceId, name: 'Novo nome' })
    socket.terminate()
  })

  it('closes every channel with code 4404 when the workspace is deleted', async () => {
    const { owner, member, workspaceId } = await setup()
    const { socket } = await listen(member.headers, workspaceId)
    const closed = closeCode(socket)

    await app.inject({
      method: 'DELETE',
      url: `/workspaces/${workspaceId}`,
      headers: owner.headers,
    })

    expect(await closed).toBe(4404)
  })

  it('announces the new owner and the departure when the owner deletes the account', async () => {
    const { owner, member, workspaceId } = await setup()
    const { socket, events } = await listen(member.headers, workspaceId)

    await app.inject({
      method: 'DELETE',
      url: '/users',
      headers: owner.headers,
      payload: {
        transfers: [{ workspaceId, newOwnerId: member.user.id }],
      },
    })

    const updated = await waitFor(events, 'member.updated')
    expect(updated.member).toMatchObject({
      userId: member.user.id,
      role: 'owner',
    })
    const removed = await waitFor(events, 'member.removed')
    expect(removed.userId).toBe(owner.user.id)
    expect(socket.readyState).toBe(socket.OPEN)
    socket.terminate()
  })

  it('closes the channels of a deleted account with code 4403', async () => {
    const { member, workspaceId } = await setup()
    const { socket } = await listen(member.headers, workspaceId)
    const closed = closeCode(socket)

    await app.inject({
      method: 'DELETE',
      url: '/users',
      headers: member.headers,
    })

    expect(await closed).toBe(4403)
  })

  it('closes the channels with code 4401 when the password changes', async () => {
    const { member, workspaceId } = await setup()
    const { socket } = await listen(member.headers, workspaceId)
    const closed = closeCode(socket)

    // O createUser grava uma senha qualquer; aqui ela precisa conferir
    await db
      .update(users)
      .set({ password: await hashPassword('123456') })
      .where(eq(users.id, member.user.id))
    const response = await app.inject({
      method: 'PATCH',
      url: '/users',
      headers: member.headers,
      payload: { currentPassword: '123456', newPassword: 'nova-senha' },
    })

    expect(response.statusCode).toBe(200)
    expect(await closed).toBe(4401)
  })
})
