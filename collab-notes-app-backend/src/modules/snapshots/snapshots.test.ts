import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { eq, sql } from 'drizzle-orm'
import * as encoding from 'lib0/encoding'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import * as syncProtocol from 'y-protocols/sync'
import * as Y from 'yjs'
import { buildApp } from '../../app.js'
import { backfillTextLength } from '../../db/backfill-text-length.js'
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
import { cleanupOldSnapshots } from './snapshots.service.js'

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

async function insertSnapshot(pageId: string, text: string, createdAt?: Date) {
  const [snapshot] = await db
    .insert(pageSnapshots)
    .values({ pageId, state: editorState(text), createdAt })
    .returning({ id: pageSnapshots.id })
  return snapshot.id
}

function listSnapshots(
  headers: Headers,
  pageId: string,
  query: Record<string, string | number> = {},
) {
  return app.inject({
    method: 'GET',
    url: `/pages/${pageId}/snapshots`,
    headers,
    query: Object.fromEntries(
      Object.entries(query).map(([key, value]) => [key, String(value)]),
    ),
  })
}

async function snapshotIds(pageId: string) {
  const rows = await db
    .select({ id: pageSnapshots.id })
    .from(pageSnapshots)
    .where(eq(pageSnapshots.pageId, pageId))
  return new Set(rows.map((row) => row.id))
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
    const { items, nextCursor } = response.json()
    expect(items.map((item: { id: string }) => item.id)).toEqual([
      newerId,
      snapshotId,
    ])
    expect(nextCursor).toBeNull()
    expect(items[0]).toMatchObject({ pageId: page.id })
    expect(items[0].size).toBeGreaterThan(0)
    expect(items[0]).not.toHaveProperty('state')
    expect(items[0]).not.toHaveProperty('cursorAt')
  })

  it('returns null characters for versions saved before the count', async () => {
    const { member: viewer, page } = await setup('viewer')

    const response = await listSnapshots(viewer.headers, page.id)

    expect(response.json().items[0].characters).toBeNull()
  })

  it('returns an empty list for a page without snapshots', async () => {
    const { owner, workspaceId } = await setup()
    const empty = await createPage(owner.headers, workspaceId)

    const response = await listSnapshots(owner.headers, empty.id)

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ items: [], nextCursor: null })
  })

  it('paginates with a cursor without skipping or repeating versions', async () => {
    const { owner, page, snapshotId } = await setup()
    // Mesmo milissegundo, microssegundos diferentes: um Date do JS não
    // distinguiria, o cursor precisa
    const base = Date.now() - 60_000
    await db.execute(sql`
      insert into ${pageSnapshots} (page_id, state, created_at)
      select ${page.id}, decode('00', 'hex'),
        to_timestamp(${base / 1000}) + (g || ' microseconds')::interval
      from generate_series(1, 4) g
    `)

    const seen: string[] = []
    let cursor: string | null = null
    let calls = 0
    do {
      const response = await listSnapshots(owner.headers, page.id, {
        limit: 2,
        ...(cursor ? { cursor } : {}),
      })
      expect(response.statusCode).toBe(200)
      const body = response.json()
      seen.push(...body.items.map((item: { id: string }) => item.id))
      cursor = body.nextCursor
      calls += 1
    } while (cursor)

    expect(calls).toBe(3)
    expect(seen).toHaveLength(5)
    expect(new Set(seen).size).toBe(5)
    expect(seen[0]).toBe(snapshotId) // o mais recente (agora) vem primeiro
  })

  it('rejects an invalid cursor with 400', async () => {
    const { owner, page } = await setup()

    const response = await listSnapshots(owner.headers, page.id, {
      cursor: 'nao-e-um-cursor',
    })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({ message: 'Cursor inválido' })
  })

  it('rejects a limit above 100 with 400', async () => {
    const { owner, page } = await setup()

    const response = await listSnapshots(owner.headers, page.id, {
      limit: 101,
    })

    expect(response.statusCode).toBe(400)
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

    const versions = await listSnapshots(editor.headers, restored.id)
    expect(versions.json().items[0].characters).toBe(12)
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
    expect(history.json().items).toHaveLength(1)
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
    expect(response.json().items).toHaveLength(1)
    expect(response.json().items[0].characters).toBe('versão do collab'.length)

    const restored = await restoreSnapshot(
      owner.headers,
      page.id,
      response.json().items[0].id,
    )
    const { state } = await loadPage(restored.json().id)
    expect(readText(state)).toContain('versão do collab')
  })
})

describe('tiered retention', () => {
  const HOUR = 3_600_000
  const DAY = 24 * HOUR
  const now = new Date()
  const ago = (ms: number) => new Date(now.getTime() - ms)
  // Início (UTC) da hora/dia/semana que contém a data
  const hourStart = (d: Date) => Math.floor(d.getTime() / HOUR) * HOUR
  const dayStart = (d: Date) => Math.floor(d.getTime() / DAY) * DAY
  const weekStart = (d: Date) =>
    dayStart(d) - ((new Date(dayStart(d)).getUTCDay() + 6) % 7) * DAY // segunda

  async function insertAt(pageId: string, at: number) {
    return insertSnapshot(pageId, 'v', new Date(at))
  }

  it('keeps everything from 24 h, then one per hour, per day and per week', async () => {
    const { owner, workspaceId, page, snapshotId: current } = await setup()
    const keep: string[] = [current]
    const drop: string[] = []

    // < 24 h: tudo fica
    keep.push(await insertAt(page.id, ago(1 * HOUR).getTime()))
    keep.push(await insertAt(page.id, ago(1 * HOUR + 60_000).getTime()))

    // 1 a 7 dias: o mais recente de cada hora
    const hour = hourStart(ago(3 * DAY))
    drop.push(await insertAt(page.id, hour + 10 * 60_000))
    keep.push(await insertAt(page.id, hour + 40 * 60_000))
    keep.push(await insertAt(page.id, hour - HOUR + 30 * 60_000)) // outra hora

    // 7 a 30 dias: o mais recente de cada dia
    const day = dayStart(ago(15 * DAY))
    drop.push(await insertAt(page.id, day + 2 * HOUR))
    keep.push(await insertAt(page.id, day + 20 * HOUR))

    // > 30 dias: o mais recente de cada semana
    const week = weekStart(ago(60 * DAY))
    drop.push(await insertAt(page.id, week + HOUR))
    keep.push(await insertAt(page.id, week + 3 * DAY))

    // Outra página na mesma hora: a regra é por página
    const other = await createPage(owner.headers, workspaceId)
    const otherKept = await insertAt(other.id, hour + 10 * 60_000)

    const deleted = await cleanupOldSnapshots(now)

    expect(deleted).toBe(drop.length)
    expect(await snapshotIds(page.id)).toEqual(new Set(keep))
    expect((await snapshotIds(other.id)).has(otherKept)).toBe(true)
  })

  it('never deletes the snapshot the collab loads the page from', async () => {
    const { owner, workspaceId } = await setup()
    const page = await createPage(owner.headers, workspaceId)
    // Página parada há meses: as duas versões caem na mesma semana
    const week = weekStart(ago(90 * DAY))
    await insertSnapshot(page.id, 'antiga', new Date(week + HOUR))
    const latest = await insertSnapshot(
      page.id,
      'a mais recente',
      new Date(week + 2 * DAY),
    )

    await cleanupOldSnapshots(now)

    expect(await snapshotIds(page.id)).toEqual(new Set([latest]))
    const { state } = await loadPage(page.id)
    expect(readText(state)).toContain('a mais recente')
  })

  it('deletes in batches until nothing is left outside the rule', async () => {
    const { page } = await setup()
    // 2.500 versões na mesma hora de 3 dias atrás: mais que um lote (1.000)
    const hour = hourStart(ago(3 * DAY))
    await db.execute(sql`
      insert into ${pageSnapshots} (page_id, state, created_at)
      select ${page.id}, decode('00', 'hex'),
        to_timestamp(${hour / 1000}) + (g || ' milliseconds')::interval
      from generate_series(1, 2500) g
    `)

    const deleted = await cleanupOldSnapshots(now)

    expect(deleted).toBe(2499)
    expect(await snapshotIds(page.id)).toHaveProperty('size', 2) // + a de agora
  })

  it('is idempotent', async () => {
    const { page } = await setup()
    const hour = hourStart(ago(3 * DAY))
    await insertAt(page.id, hour + 60_000)
    await insertAt(page.id, hour + 2 * 60_000)

    expect(await cleanupOldSnapshots(now)).toBeGreaterThan(0)
    const before = await snapshotIds(page.id)
    await cleanupOldSnapshots(now)

    expect(await snapshotIds(page.id)).toEqual(before)
  })
})

describe('GET /pages/:id/snapshots/:snapshotId', () => {
  function getSnapshot(headers: Headers, pageId: string, snapshotId: string) {
    return app.inject({
      method: 'GET',
      url: `/pages/${pageId}/snapshots/${snapshotId}`,
      headers,
    })
  }

  it('returns the version content for a read-only preview', async () => {
    const { member: viewer, page, snapshotId } = await setup('viewer')

    const response = await getSnapshot(viewer.headers, page.id, snapshotId)

    expect(response.statusCode).toBe(200)
    const body = response.json()
    expect(body).toMatchObject({ id: snapshotId, pageId: page.id })
    expect(body.size).toBeGreaterThan(0)
    // O front faz o mesmo: base64 → bytes → Y.applyUpdate
    const bytes = new Uint8Array(Buffer.from(body.state, 'base64'))
    expect(bytes.byteLength).toBe(body.size)
    expect(readText(bytes)).toContain('Rio em março')
  })

  it('responds 404 for a snapshot of another page', async () => {
    const { owner, workspaceId, snapshotId } = await setup()
    const other = await createPage(owner.headers, workspaceId)

    const response = await getSnapshot(owner.headers, other.id, snapshotId)

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ message: 'Snapshot não encontrado' })
  })

  it('responds 404 to non-members', async () => {
    const { page, snapshotId } = await setup()
    const outsider = await createUser()

    const response = await getSnapshot(outsider.headers, page.id, snapshotId)

    expect(response.statusCode).toBe(404)
  })

  it('requires authentication', async () => {
    const { page, snapshotId } = await setup()

    const response = await app.inject({
      method: 'GET',
      url: `/pages/${page.id}/snapshots/${snapshotId}`,
    })

    expect(response.statusCode).toBe(401)
  })
})

describe('backfillTextLength', () => {
  async function textLength(snapshotId: string) {
    const [row] = await db
      .select({ textLength: pageSnapshots.textLength })
      .from(pageSnapshots)
      .where(eq(pageSnapshots.id, snapshotId))
    return row.textLength
  }

  it('counts the characters of versions saved before the column', async () => {
    const { page, snapshotId } = await setup()
    const emojiId = await insertSnapshot(page.id, '👋 oi')

    await backfillTextLength(1) // lotes de 1: passa pelo avanço por chave

    expect(await textLength(snapshotId)).toBe(12) // 'Rio em março'
    expect(await textLength(emojiId)).toBe(4) // o emoji conta como 1
  })

  it('skips a version whose state cannot be read', async () => {
    const { page, snapshotId } = await setup()
    const [broken] = await db
      .insert(pageSnapshots)
      .values({ pageId: page.id, state: new Uint8Array([0]) })
      .returning({ id: pageSnapshots.id })

    const { skipped } = await backfillTextLength()

    expect(skipped).toBeGreaterThanOrEqual(1)
    expect(await textLength(broken.id)).toBeNull()
    expect(await textLength(snapshotId)).toBe(12)
  })

  it('keeps versions that already have a count', async () => {
    const { page } = await setup()
    const [counted] = await db
      .insert(pageSnapshots)
      .values({ pageId: page.id, state: editorState('abc'), textLength: 99 })
      .returning({ id: pageSnapshots.id })

    await backfillTextLength()

    expect(await textLength(counted.id)).toBe(99)
  })
})
