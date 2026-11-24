import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { eq } from 'drizzle-orm'
import * as encoding from 'lib0/encoding'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import * as syncProtocol from 'y-protocols/sync'
import * as Y from 'yjs'
import { buildApp } from '../../app.js'
import { db } from '../../db/client.js'
import {
  pageSnapshots,
  pages,
  users,
  workspaceMembers,
} from '../../db/schema/index.js'
import type { WorkspaceRole } from '../../lib/access.js'
import { loadPage } from '../collab/collab.persistence.js'
import { acquire } from '../collab/doc-manager.js'
import { EDITOR_FRAGMENT } from '../collab/shared-doc.js'

const app = buildApp()

type Headers = { authorization: string }
type Page = { id: string; parentId: string | null; title: string }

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
  return response.json().id as string
}

async function createPage(
  headers: Headers,
  workspaceId: string,
  payload: Record<string, unknown> = {},
) {
  const response = await app.inject({
    method: 'POST',
    url: `/workspaces/${workspaceId}/pages`,
    headers,
    payload,
  })
  return response.json() as Page
}

// Documento com um parágrafo, no mesmo formato que o editor grava
function paragraphDoc(text: string) {
  const doc = new Y.Doc()
  const paragraph = new Y.XmlElement('paragraph')
  paragraph.insert(0, [new Y.XmlText(text)])
  doc.getXmlFragment(EDITOR_FRAGMENT).insert(0, [paragraph])
  return doc
}

function editorState(text: string) {
  const doc = paragraphDoc(text)
  const state = Y.encodeStateAsUpdate(doc)
  doc.destroy()
  return state
}

function readText(state: Uint8Array | null) {
  const doc = new Y.Doc()
  if (state) Y.applyUpdate(doc, state)
  const text = doc.getXmlFragment(EDITOR_FRAGMENT).toString()
  doc.destroy()
  return text
}

async function insertSnapshot(pageId: string, text: string) {
  const [snapshot] = await db
    .insert(pageSnapshots)
    .values({ pageId, state: editorState(text) })
    .returning({ id: pageSnapshots.id })
  return snapshot.id
}

function listSnapshots(headers: Headers, pageId: string) {
  return app.inject({
    method: 'GET',
    url: `/pages/${pageId}/snapshots`,
    headers,
  })
}

function restoreSnapshot(headers: Headers, pageId: string, snapshotId: string) {
  return app.inject({
    method: 'POST',
    url: `/pages/${pageId}/snapshots/${snapshotId}/restore`,
    headers,
  })
}

// Workspace com owner, um membro com o papel pedido e uma página com snapshot
async function setup(memberRole: WorkspaceRole = 'editor') {
  const owner = await createUser()
  const member = await createUser()
  const workspaceId = await createWorkspace(owner.headers)
  await db
    .insert(workspaceMembers)
    .values({ workspaceId, userId: member.user.id, role: memberRole })
  const page = await createPage(owner.headers, workspaceId, {
    title: 'Viagem',
  })
  const snapshotId = await insertSnapshot(page.id, 'Rio em março')
  return { owner, member, workspaceId, page, snapshotId }
}

beforeAll(async () => {
  await app.ready()
})

afterAll(async () => {
  await app.close()
})

describe('GET /pages/:id/snapshots', () => {
  it('lists versions newest first, without the binary state', async () => {
    const { member: viewer, page, snapshotId } = await setup('viewer')
    await sleep(10) // created_at diferente
    const newerId = await insertSnapshot(page.id, 'Rio em abril')

    const response = await listSnapshots(viewer.headers, page.id)

    expect(response.statusCode).toBe(200)
    const items = response.json()
    expect(items.map((item: { id: string }) => item.id)).toEqual([
      newerId,
      snapshotId,
    ])
    expect(items[0]).toMatchObject({ pageId: page.id })
    expect(items[0].size).toBeGreaterThan(0)
    expect(items[0]).not.toHaveProperty('state')
  })

  it('returns an empty list for a page without snapshots', async () => {
    const { owner, workspaceId } = await setup()
    const empty = await createPage(owner.headers, workspaceId)

    const response = await listSnapshots(owner.headers, empty.id)

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual([])
  })

  it('responds 404 to non-members', async () => {
    const { page } = await setup()
    const outsider = await createUser()

    const response = await listSnapshots(outsider.headers, page.id)

    expect(response.statusCode).toBe(404)
  })

  it('responds 404 for a page that does not exist', async () => {
    const { owner } = await setup()

    const response = await listSnapshots(owner.headers, randomUUID())

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ message: 'Página não encontrada' })
  })

  it('rejects an invalid id with 400', async () => {
    const { owner } = await setup()

    const response = await listSnapshots(owner.headers, 'abc')

    expect(response.statusCode).toBe(400)
  })

  it('requires authentication', async () => {
    const { page } = await setup()

    const response = await app.inject({
      method: 'GET',
      url: `/pages/${page.id}/snapshots`,
    })

    expect(response.statusCode).toBe(401)
  })
})

describe('POST /pages/:id/snapshots/:snapshotId/restore', () => {
  it('creates a new page with the snapshot content', async () => {
    const { member: editor, workspaceId, page, snapshotId } = await setup()

    const response = await restoreSnapshot(editor.headers, page.id, snapshotId)

    expect(response.statusCode).toBe(201)
    const restored = response.json()
    expect(restored.id).not.toBe(page.id)
    expect(restored).toMatchObject({
      workspaceId,
      parentId: null,
      title: 'Viagem (restaurada)',
      createdBy: editor.user.id,
      archivedAt: null,
    })

    // É o que o collab carrega ao abrir a página nova
    const { state } = await loadPage(restored.id)
    expect(readText(state)).toContain('Rio em março')

    const [row] = await db
      .select({ plainText: pages.plainText })
      .from(pages)
      .where(eq(pages.id, restored.id))
    expect(row.plainText).toBe('Rio em março')
  })

  it('keeps the original page and its history untouched', async () => {
    const { owner, page, snapshotId } = await setup()

    await restoreSnapshot(owner.headers, page.id, snapshotId)

    const original = await app.inject({
      method: 'GET',
      url: `/pages/${page.id}`,
      headers: owner.headers,
    })
    expect(original.json().title).toBe('Viagem')
    const history = await listSnapshots(owner.headers, page.id)
    expect(history.json()).toHaveLength(1)
  })

  it('places the copy next to the original, under the same parent', async () => {
    const { owner, workspaceId } = await setup()
    const parent = await createPage(owner.headers, workspaceId)
    const child = await createPage(owner.headers, workspaceId, {
      parentId: parent.id,
    })
    const snapshotId = await insertSnapshot(child.id, 'texto')

    const response = await restoreSnapshot(owner.headers, child.id, snapshotId)

    expect(response.json().parentId).toBe(parent.id)
  })

  it('places the copy at the root when the parent is archived', async () => {
    const { owner, workspaceId } = await setup()
    const parent = await createPage(owner.headers, workspaceId)
    const child = await createPage(owner.headers, workspaceId, {
      parentId: parent.id,
    })
    const snapshotId = await insertSnapshot(child.id, 'texto')
    await app.inject({
      method: 'DELETE',
      url: `/pages/${parent.id}`,
      headers: owner.headers,
    })

    const response = await restoreSnapshot(owner.headers, child.id, snapshotId)

    expect(response.statusCode).toBe(201)
    expect(response.json()).toMatchObject({ parentId: null, archivedAt: null })
  })

  it('truncates long titles to fit the suffix', async () => {
    const { owner, workspaceId } = await setup()
    const longPage = await createPage(owner.headers, workspaceId, {
      title: 'a'.repeat(255),
    })
    const snapshotId = await insertSnapshot(longPage.id, 'texto')

    const response = await restoreSnapshot(
      owner.headers,
      longPage.id,
      snapshotId,
    )

    expect(response.statusCode).toBe(201)
    expect(response.json().title).toHaveLength(255)
    expect(response.json().title.endsWith(' (restaurada)')).toBe(true)
  })

  it('responds 404 for a snapshot of another page', async () => {
    const { owner, workspaceId, snapshotId } = await setup()
    const other = await createPage(owner.headers, workspaceId)

    const response = await restoreSnapshot(owner.headers, other.id, snapshotId)

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ message: 'Snapshot não encontrado' })
  })

  it('responds 404 for a snapshot that does not exist', async () => {
    const { owner, page } = await setup()

    const response = await restoreSnapshot(owner.headers, page.id, randomUUID())

    expect(response.statusCode).toBe(404)
  })

  it('rejects a viewer with 403', async () => {
    const { member: viewer, page, snapshotId } = await setup('viewer')

    const response = await restoreSnapshot(viewer.headers, page.id, snapshotId)

    expect(response.statusCode).toBe(403)
  })

  it('responds 404 to non-members', async () => {
    const { page, snapshotId } = await setup()
    const outsider = await createUser()

    const response = await restoreSnapshot(
      outsider.headers,
      page.id,
      snapshotId,
    )

    expect(response.statusCode).toBe(404)
  })

  it('rejects an invalid snapshot id with 400', async () => {
    const { owner, page } = await setup()

    const response = await restoreSnapshot(owner.headers, page.id, 'abc')

    expect(response.statusCode).toBe(400)
  })

  it('requires authentication', async () => {
    const { page, snapshotId } = await setup()

    const response = await app.inject({
      method: 'POST',
      url: `/pages/${page.id}/snapshots/${snapshotId}/restore`,
    })

    expect(response.statusCode).toBe(401)
  })
})

describe('with the collab module', () => {
  it('lists the version saved when everyone leaves the page', async () => {
    const { owner, workspaceId } = await setup()
    const page = await createPage(owner.headers, workspaceId)
    const ticket = app.jwt.sign(
      { sub: owner.user.id, typ: 'collab', pageId: page.id, role: 'owner' },
      { expiresIn: '60s' },
    )
    const socket = await app.injectWS(`/collab/${page.id}?ticket=${ticket}`)
    const encoder = encoding.createEncoder()
    encoding.writeVarUint(encoder, 0) // MESSAGE_SYNC
    syncProtocol.writeUpdate(
      encoder,
      Y.encodeStateAsUpdate(paragraphDoc('versão do collab')),
    )
    socket.send(encoding.toUint8Array(encoder))

    const shared = await acquire(page.id, app.log)
    await vi.waitFor(() =>
      expect(shared.doc.getXmlFragment(EDITOR_FRAGMENT).length).toBe(1),
    )
    socket.terminate()
    await shared.destroy() // o que o doc-manager faz 30 s depois

    const response = await listSnapshots(owner.headers, page.id)
    expect(response.json()).toHaveLength(1)

    const restored = await restoreSnapshot(
      owner.headers,
      page.id,
      response.json()[0].id,
    )
    const { state } = await loadPage(restored.json().id)
    expect(readText(state)).toContain('versão do collab')
  })
})
