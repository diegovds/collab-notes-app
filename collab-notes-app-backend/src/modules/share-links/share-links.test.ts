import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { eq } from 'drizzle-orm'
import * as encoding from 'lib0/encoding'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { WebSocket } from 'ws'
import * as syncProtocol from 'y-protocols/sync'
import * as Y from 'yjs'
import { buildApp } from '../../app.js'
import { db } from '../../db/client.js'
import { shareLinks, users, workspaceMembers } from '../../db/schema/index.js'
import type { WorkspaceRole } from '../../lib/access.js'
import { hashToken } from '../../lib/token.js'
import { acquire } from '../collab/doc-manager.js'

const app = buildApp()

type Headers = { authorization: string }
type CreatedLink = { id: string; token: string; pageId: string }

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

// Workspace com owner, um membro com o papel pedido e uma página
async function setup(memberRole: WorkspaceRole = 'editor') {
  const owner = await createUser()
  const member = await createUser()
  const workspace = await app.inject({
    method: 'POST',
    url: '/workspaces',
    headers: owner.headers,
    payload: { name: 'Time' },
  })
  const workspaceId = workspace.json().id as string
  await db
    .insert(workspaceMembers)
    .values({ workspaceId, userId: member.user.id, role: memberRole })
  const page = await app.inject({
    method: 'POST',
    url: `/workspaces/${workspaceId}/pages`,
    headers: owner.headers,
    payload: { title: 'Viagem' },
  })
  return { owner, member, workspaceId, pageId: page.json().id as string }
}

function createLink(
  headers: Headers | undefined,
  pageId: string,
  payload: Record<string, unknown> = {},
) {
  return app.inject({
    method: 'POST',
    url: `/pages/${pageId}/share-links`,
    headers,
    payload,
  })
}

async function createLinkOk(
  headers: Headers,
  pageId: string,
  payload: Record<string, unknown> = {},
) {
  return (await createLink(headers, pageId, payload)).json() as CreatedLink
}

function listLinks(headers: Headers, pageId: string) {
  return app.inject({
    method: 'GET',
    url: `/pages/${pageId}/share-links`,
    headers,
  })
}

function revokeLink(headers: Headers, id: string) {
  return app.inject({ method: 'DELETE', url: `/share-links/${id}`, headers })
}

function shareTicket(token: string) {
  return app.inject({ method: 'POST', url: `/share/${token}/ticket` })
}

async function connectWithLink(token: string) {
  const { ticket, pageId } = (await shareTicket(token)).json()
  const socket = await app.injectWS(`/collab/${pageId}?ticket=${ticket}`)
  await acquire(pageId, app.log)
  await sleep(50)
  return socket
}

function sendText(socket: WebSocket, text: string) {
  const doc = new Y.Doc()
  doc.getText('t').insert(0, text)
  const encoder = encoding.createEncoder()
  encoding.writeVarUint(encoder, 0) // MESSAGE_SYNC
  syncProtocol.writeUpdate(encoder, Y.encodeStateAsUpdate(doc))
  socket.send(encoding.toUint8Array(encoder))
}

async function textOf(pageId: string) {
  return (await acquire(pageId, app.log)).doc.getText('t').toString()
}

function closeCode(socket: WebSocket) {
  return new Promise<number>((resolve) => socket.on('close', resolve))
}

beforeAll(async () => {
  await app.ready()
})

afterAll(async () => {
  await app.close()
})

describe('POST /pages/:id/share-links', () => {
  it('creates a viewer link that never expires by default', async () => {
    const { member: editor, pageId } = await setup('editor')

    const response = await createLink(editor.headers, pageId)

    expect(response.statusCode).toBe(201)
    const link = response.json()
    expect(link).toMatchObject({
      pageId,
      role: 'viewer',
      expiresAt: null,
      createdBy: editor.user.id,
    })
    expect(link.token).toEqual(expect.any(String))
    expect(link).not.toHaveProperty('tokenHash')
  })

  it('stores only the hash of the token', async () => {
    const { owner, pageId } = await setup()
    const link = await createLinkOk(owner.headers, pageId)

    const [row] = await db
      .select({ tokenHash: shareLinks.tokenHash })
      .from(shareLinks)
      .where(eq(shareLinks.id, link.id))

    expect(row.tokenHash).toBe(hashToken(link.token))
    expect(row.tokenHash).not.toBe(link.token)
  })

  it('creates an editor link with an expiration date', async () => {
    const { owner, pageId } = await setup()
    const expiresAt = new Date(Date.now() + 86_400_000).toISOString()

    const response = await createLink(owner.headers, pageId, {
      role: 'editor',
      expiresAt,
    })

    expect(response.statusCode).toBe(201)
    expect(response.json()).toMatchObject({ role: 'editor', expiresAt })
  })

  it('rejects an expiration date in the past with 400', async () => {
    const { owner, pageId } = await setup()

    const response = await createLink(owner.headers, pageId, {
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({
      message: 'A data de expiração precisa estar no futuro',
    })
  })

  it('rejects an owner role with 400', async () => {
    const { owner, pageId } = await setup()

    const response = await createLink(owner.headers, pageId, { role: 'owner' })

    expect(response.statusCode).toBe(400)
  })

  it('rejects a viewer with 403', async () => {
    const { member: viewer, pageId } = await setup('viewer')

    const response = await createLink(viewer.headers, pageId)

    expect(response.statusCode).toBe(403)
  })

  it('responds 404 to non-members', async () => {
    const { pageId } = await setup()
    const outsider = await createUser()

    const response = await createLink(outsider.headers, pageId)

    expect(response.statusCode).toBe(404)
  })

  it('requires authentication', async () => {
    const { pageId } = await setup()

    const response = await createLink(undefined, pageId)

    expect(response.statusCode).toBe(401)
  })
})

describe('GET /pages/:id/share-links', () => {
  it('lists the links of the page without tokens', async () => {
    const { owner, pageId } = await setup()
    const first = await createLinkOk(owner.headers, pageId)
    await sleep(10) // created_at diferente
    const second = await createLinkOk(owner.headers, pageId, {
      role: 'editor',
    })

    const response = await listLinks(owner.headers, pageId)

    expect(response.statusCode).toBe(200)
    const links = response.json()
    expect(links.map((link: { id: string }) => link.id)).toEqual([
      second.id,
      first.id,
    ])
    expect(links[0]).not.toHaveProperty('token')
    expect(links[0]).not.toHaveProperty('tokenHash')
  })

  it('rejects a viewer with 403', async () => {
    const { member: viewer, pageId } = await setup('viewer')

    const response = await listLinks(viewer.headers, pageId)

    expect(response.statusCode).toBe(403)
  })
})

describe('DELETE /share-links/:id', () => {
  it('revokes the link, which stops working', async () => {
    const { member: editor, owner, pageId } = await setup('editor')
    const link = await createLinkOk(owner.headers, pageId)

    const response = await revokeLink(editor.headers, link.id)

    expect(response.statusCode).toBe(204)
    expect((await shareTicket(link.token)).statusCode).toBe(404)
  })

  it('disconnects whoever joined through the link with code 4403', async () => {
    const { owner, pageId } = await setup()
    const link = await createLinkOk(owner.headers, pageId)
    const socket = await connectWithLink(link.token)
    const closed = closeCode(socket)

    await revokeLink(owner.headers, link.id)

    expect(await closed).toBe(4403)
  })

  it('disconnects viewer and editor links with code 4403 when the page goes to the trash', async () => {
    const { owner, member, pageId } = await setup()
    const viewerLink = await createLinkOk(owner.headers, pageId)
    const editorLink = await createLinkOk(owner.headers, pageId, {
      role: 'editor',
    })
    const viewer = await connectWithLink(viewerLink.token)
    const editor = await connectWithLink(editorLink.token)
    const viewerClosed = closeCode(viewer)
    const editorClosed = closeCode(editor)

    await app.inject({
      method: 'DELETE',
      url: `/pages/${pageId}`,
      headers: member.headers,
    })

    // Página na lixeira não abre por link: os dois caem, sem reconectar
    expect(await viewerClosed).toBe(4403)
    expect(await editorClosed).toBe(4403)
  })

  it('rejects a viewer with 403', async () => {
    const { member: viewer, owner, pageId } = await setup('viewer')
    const link = await createLinkOk(owner.headers, pageId)

    const response = await revokeLink(viewer.headers, link.id)

    expect(response.statusCode).toBe(403)
  })

  it('responds 404 to non-members', async () => {
    const { owner, pageId } = await setup()
    const link = await createLinkOk(owner.headers, pageId)
    const outsider = await createUser()

    const response = await revokeLink(outsider.headers, link.id)

    expect(response.statusCode).toBe(404)
  })

  it('responds 404 for a link that does not exist', async () => {
    const { owner } = await setup()

    const response = await revokeLink(owner.headers, randomUUID())

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ message: 'Link não encontrado' })
  })
})

describe('POST /share/:token/ticket', () => {
  it('issues a collab ticket without authentication', async () => {
    const { owner, pageId } = await setup()
    const link = await createLinkOk(owner.headers, pageId, { role: 'editor' })

    const response = await shareTicket(link.token)

    expect(response.statusCode).toBe(200)
    const body = response.json()
    expect(body).toMatchObject({
      expiresIn: 60,
      pageId,
      role: 'editor',
      title: 'Viagem',
      icon: null,
    })
    expect(app.jwt.decode(body.ticket)).toMatchObject({
      sub: `share:${link.id}`,
      typ: 'collab',
      pageId,
      role: 'editor',
    })
  })

  it('responds 404 for an unknown token', async () => {
    const response = await shareTicket('token-que-nao-existe')

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ message: 'Link inválido ou expirado' })
  })

  it('responds 404 for an expired link', async () => {
    const { owner, pageId } = await setup()
    const link = await createLinkOk(owner.headers, pageId)
    await db
      .update(shareLinks)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(shareLinks.id, link.id))

    const response = await shareTicket(link.token)

    expect(response.statusCode).toBe(404)
  })

  it('responds 404 when the page is in the trash', async () => {
    const { owner, pageId } = await setup()
    const link = await createLinkOk(owner.headers, pageId)
    await app.inject({
      method: 'DELETE',
      url: `/pages/${pageId}`,
      headers: owner.headers,
    })

    const response = await shareTicket(link.token)

    expect(response.statusCode).toBe(404)
  })
})

describe('collab through a link', () => {
  it('applies edits from an editor link', async () => {
    const { owner, pageId } = await setup()
    const link = await createLinkOk(owner.headers, pageId, { role: 'editor' })
    const socket = await connectWithLink(link.token)

    sendText(socket, 'convidado')

    await vi.waitFor(async () => expect(await textOf(pageId)).toBe('convidado'))
    socket.terminate()
  })

  it('discards edits from a viewer link', async () => {
    const { owner, pageId } = await setup()
    const link = await createLinkOk(owner.headers, pageId)
    const socket = await connectWithLink(link.token)

    sendText(socket, 'invasão')
    await sleep(200)

    expect(await textOf(pageId)).toBe('')
    socket.terminate()
  })

  it('disconnects with code 4403 when the link expires', async () => {
    const { owner, pageId } = await setup()
    const link = await createLinkOk(owner.headers, pageId, {
      role: 'editor',
      expiresAt: new Date(Date.now() + 1000).toISOString(),
    })
    const socket = await connectWithLink(link.token)
    expect(socket.readyState).toBe(socket.OPEN)

    expect(await closeCode(socket)).toBe(4403)
  })

  it('keeps a link that expires in months connected', async () => {
    const { owner, pageId } = await setup()
    // Mais que o limite do setTimeout (~24,8 dias)
    const link = await createLinkOk(owner.headers, pageId, {
      expiresAt: new Date(Date.now() + 90 * 86_400_000).toISOString(),
    })
    const socket = await connectWithLink(link.token)
    await sleep(200)

    expect(socket.readyState).toBe(socket.OPEN)
    socket.terminate()
  })

  it('rejects a still valid ticket of a revoked link with code 4403', async () => {
    const { owner, pageId } = await setup()
    const link = await createLinkOk(owner.headers, pageId, { role: 'editor' })
    const { ticket } = (await shareTicket(link.token)).json()
    await revokeLink(owner.headers, link.id)

    const socket = await app.injectWS(`/collab/${pageId}?ticket=${ticket}`)

    expect(await closeCode(socket)).toBe(4403)
  })
})
