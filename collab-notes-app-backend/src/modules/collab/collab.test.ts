import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { eq } from 'drizzle-orm'
import * as decoding from 'lib0/decoding'
import * as encoding from 'lib0/encoding'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { RawData, WebSocket } from 'ws'
import * as syncProtocol from 'y-protocols/sync'
import * as Y from 'yjs'
import { buildApp } from '../../app.js'
import { db } from '../../db/client.js'
import { pages, users, workspaceMembers } from '../../db/schema/index.js'
import type { WorkspaceRole } from '../../lib/access.js'
import { loadPage } from './collab.persistence.js'
import type { CollabRole } from './collab.service.js'
import { acquire } from './doc-manager.js'
import { EDITOR_FRAGMENT } from './shared-doc.js'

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
  const [page] = await db.insert(pages).values({ workspaceId }).returning()
  return { owner, member, workspaceId, pageId: page.id }
}

function ticketFor(userId: string, pageId: string, role: CollabRole) {
  return app.jwt.sign(
    { sub: userId, typ: 'collab', pageId, role },
    { expiresIn: '60s' },
  )
}

function requestTicket(headers: Headers | undefined, payload: unknown) {
  return app.inject({
    method: 'POST',
    url: '/collab/ticket',
    headers,
    payload: payload as Record<string, unknown>,
  })
}

function connect(pageId: string, ticket: string, server = app) {
  return server.injectWS(`/collab/${pageId}?ticket=${ticket}`)
}

function closeCode(socket: WebSocket) {
  return new Promise<number>((resolve) => socket.on('close', resolve))
}

function syncMessage(write: (encoder: encoding.Encoder) => void) {
  const encoder = encoding.createEncoder()
  encoding.writeVarUint(encoder, 0) // MESSAGE_SYNC
  write(encoder)
  return encoding.toUint8Array(encoder)
}

function sendUpdate(socket: WebSocket, doc: Y.Doc) {
  socket.send(
    syncMessage((encoder) =>
      syncProtocol.writeUpdate(encoder, Y.encodeStateAsUpdate(doc)),
    ),
  )
}

/**
 * Cliente mínimo: aplica num Y.Doc local tudo que o servidor manda e pede o
 * estado atual (sync step 1), como o y-websocket faz ao conectar.
 */
function mirror(socket: WebSocket) {
  const doc = new Y.Doc()
  socket.on('message', (data: RawData) => {
    const decoder = decoding.createDecoder(new Uint8Array(data as Buffer))
    if (decoding.readVarUint(decoder) !== 0) return // ignora awareness
    syncProtocol.readSyncMessage(decoder, encoding.createEncoder(), doc, null)
  })
  socket.send(
    syncMessage((encoder) => syncProtocol.writeSyncStep1(encoder, doc)),
  )
  return doc
}

function paragraphDoc(text: string) {
  const doc = new Y.Doc()
  const paragraph = new Y.XmlElement('paragraph')
  paragraph.insert(0, [new Y.XmlText(text)])
  doc.getXmlFragment(EDITOR_FRAGMENT).insert(0, [paragraph])
  return doc
}

beforeAll(async () => {
  await app.ready()
})

afterAll(async () => {
  await app.close()
})

describe('POST /collab/ticket', () => {
  it('issues a ticket carrying the member role', async () => {
    const { member: viewer, pageId } = await setup('viewer')

    const response = await requestTicket(viewer.headers, { pageId })

    expect(response.statusCode).toBe(200)
    const { ticket, expiresIn } = response.json()
    expect(expiresIn).toBe(60)
    expect(app.jwt.decode(ticket)).toMatchObject({
      sub: viewer.user.id,
      typ: 'collab',
      pageId,
      role: 'viewer',
    })
  })

  it('responds 404 to non-members', async () => {
    const { pageId } = await setup()
    const outsider = await createUser()

    const response = await requestTicket(outsider.headers, { pageId })

    expect(response.statusCode).toBe(404)
  })

  it('responds 404 for a page that does not exist', async () => {
    const { owner } = await setup()

    const response = await requestTicket(owner.headers, {
      pageId: randomUUID(),
    })

    expect(response.statusCode).toBe(404)
  })

  it('rejects an invalid body with 400', async () => {
    const { owner } = await setup()

    const response = await requestTicket(owner.headers, { pageId: 'abc' })

    expect(response.statusCode).toBe(400)
  })

  it('requires authentication', async () => {
    const { pageId } = await setup()

    const response = await requestTicket(undefined, { pageId })

    expect(response.statusCode).toBe(401)
  })

  it('does not accept a ticket as an access token', async () => {
    const { member, pageId } = await setup()
    const ticket = ticketFor(member.user.id, pageId, 'editor')

    const response = await requestTicket(
      { authorization: `Bearer ${ticket}` },
      { pageId },
    )

    expect(response.statusCode).toBe(401)
  })
})

describe('WebSocket /collab/:pageId', () => {
  it('rejects an invalid ticket with code 4401', async () => {
    const { pageId } = await setup()
    const socket = await connect(pageId, 'ticket-falso')

    expect(await closeCode(socket)).toBe(4401)
  })

  it('rejects a ticket issued for another page with code 4401', async () => {
    const { member, pageId } = await setup()
    const other = await setup()
    const socket = await connect(
      other.pageId,
      ticketFor(member.user.id, pageId, 'editor'),
    )

    expect(await closeCode(socket)).toBe(4401)
  })

  it('rejects an access token used as a ticket with code 4401', async () => {
    const { member, pageId } = await setup()
    const accessToken = app.jwt.sign({ sub: member.user.id, typ: 'access' })
    const socket = await connect(pageId, accessToken)

    expect(await closeCode(socket)).toBe(4401)
  })

  it('discards updates from a viewer', async () => {
    const { member, pageId } = await setup('viewer')
    const socket = await connect(
      pageId,
      ticketFor(member.user.id, pageId, 'viewer'),
    )
    const local = new Y.Doc()
    local.getText('t').insert(0, 'invasão')
    sendUpdate(socket, local)

    await sleep(200)
    const shared = await acquire(pageId, app.log)
    expect(shared.doc.getText('t').toString()).toBe('')
    socket.terminate()
  })

  it('applies and persists updates from an editor', async () => {
    const { member, pageId } = await setup()
    const socket = await connect(
      pageId,
      ticketFor(member.user.id, pageId, 'editor'),
    )
    const local = new Y.Doc()
    local.getText('t').insert(0, 'olá')
    sendUpdate(socket, local)

    const shared = await acquire(pageId, app.log)
    await vi.waitFor(() =>
      expect(shared.doc.getText('t').toString()).toBe('olá'),
    )

    // Força a gravação e confere lendo direto do banco
    await shared.flush()
    const { state } = await loadPage(pageId)
    const reloaded = new Y.Doc()
    if (state) Y.applyUpdate(reloaded, state)
    expect(reloaded.getText('t').toString()).toBe('olá')
    socket.terminate()
  })

  it('broadcasts an edit to the other people on the page', async () => {
    const { owner, member, pageId } = await setup()
    const ana = await connect(
      pageId,
      ticketFor(member.user.id, pageId, 'editor'),
    )
    const bruno = await connect(
      pageId,
      ticketFor(owner.user.id, pageId, 'owner'),
    )
    const brunoDoc = mirror(bruno)

    const local = new Y.Doc()
    local.getText('t').insert(0, 'oi, Bruno')
    sendUpdate(ana, local)

    await vi.waitFor(() =>
      expect(brunoDoc.getText('t').toString()).toBe('oi, Bruno'),
    )
    ana.terminate()
    bruno.terminate()
  })

  it('sends the current document to a viewer', async () => {
    const { owner, member, pageId } = await setup('viewer')
    const editor = await connect(
      pageId,
      ticketFor(owner.user.id, pageId, 'owner'),
    )
    const local = new Y.Doc()
    local.getText('t').insert(0, 'pode ler')
    sendUpdate(editor, local)
    const shared = await acquire(pageId, app.log)
    await vi.waitFor(() =>
      expect(shared.doc.getText('t').toString()).toBe('pode ler'),
    )

    const viewer = await connect(
      pageId,
      ticketFor(member.user.id, pageId, 'viewer'),
    )
    const viewerDoc = mirror(viewer)

    await vi.waitFor(() =>
      expect(viewerDoc.getText('t').toString()).toBe('pode ler'),
    )
    editor.terminate()
    viewer.terminate()
  })
})

describe('membership changes', () => {
  it('disconnects a removed member with code 4403', async () => {
    const { owner, member, workspaceId, pageId } = await setup()
    const socket = await connect(
      pageId,
      ticketFor(member.user.id, pageId, 'editor'),
    )
    await acquire(pageId, app.log) // garante que a conexão já entrou
    await sleep(50)
    const closed = closeCode(socket)

    const response = await app.inject({
      method: 'DELETE',
      url: `/workspaces/${workspaceId}/members/${member.user.id}`,
      headers: owner.headers,
    })

    expect(response.statusCode).toBe(204)
    expect(await closed).toBe(4403)
  })

  it('disconnects a member whose role changed with code 4401', async () => {
    const { owner, member, workspaceId, pageId } = await setup('editor')
    const socket = await connect(
      pageId,
      ticketFor(member.user.id, pageId, 'editor'),
    )
    await acquire(pageId, app.log)
    await sleep(50)
    const closed = closeCode(socket)

    await app.inject({
      method: 'PATCH',
      url: `/workspaces/${workspaceId}/members/${member.user.id}`,
      headers: owner.headers,
      payload: { role: 'viewer' },
    })

    expect(await closed).toBe(4401)
  })

  it('keeps the other people connected', async () => {
    const { owner, member, workspaceId, pageId } = await setup()
    const ownerSocket = await connect(
      pageId,
      ticketFor(owner.user.id, pageId, 'owner'),
    )
    const memberSocket = await connect(
      pageId,
      ticketFor(member.user.id, pageId, 'editor'),
    )
    await acquire(pageId, app.log)
    await sleep(50)
    const memberClosed = closeCode(memberSocket)

    await app.inject({
      method: 'DELETE',
      url: `/workspaces/${workspaceId}/members/${member.user.id}`,
      headers: owner.headers,
    })
    await memberClosed

    expect(ownerSocket.readyState).toBe(ownerSocket.OPEN)
    ownerSocket.terminate()
  })
})

// Por último: closeAll() é global e descarrega todos os documentos abertos
describe('restart', () => {
  it('saves open documents on shutdown and loads them back', async () => {
    const { member, pageId } = await setup()
    const first = buildApp()
    await first.ready()
    const socket = await connect(
      pageId,
      ticketFor(member.user.id, pageId, 'editor'),
      first,
    )
    sendUpdate(socket, paragraphDoc('Nossa viagem'))
    const shared = await acquire(pageId, first.log)
    await vi.waitFor(() =>
      expect(shared.doc.getXmlFragment(EDITOR_FRAGMENT).length).toBe(1),
    )
    socket.terminate()

    await first.close() // onClose: salva, compacta e libera a memória

    const [row] = await db
      .select({ plainText: pages.plainText })
      .from(pages)
      .where(eq(pages.id, pageId))
    expect(row.plainText).toBe('Nossa viagem')

    const viewer = await connect(
      pageId,
      ticketFor(member.user.id, pageId, 'viewer'),
    )
    const viewerDoc = mirror(viewer)
    await vi.waitFor(() =>
      expect(viewerDoc.getXmlFragment(EDITOR_FRAGMENT).toString()).toContain(
        'Nossa viagem',
      ),
    )
    viewer.terminate()
  })
})
