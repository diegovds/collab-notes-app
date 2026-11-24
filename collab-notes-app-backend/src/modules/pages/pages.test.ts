import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildApp } from '../../app.js'
import { db } from '../../db/client.js'
import { pages, users, workspaceMembers } from '../../db/schema/index.js'
import type { WorkspaceRole } from '../../lib/access.js'
import { withTreeLock } from './pages.repository.js'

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

async function addMember(
  workspaceId: string,
  userId: string,
  role: WorkspaceRole,
) {
  await db.insert(workspaceMembers).values({ workspaceId, userId, role })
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

async function createPageOk(
  headers: Headers,
  workspaceId: string,
  payload: Record<string, unknown> = {},
) {
  return (await createPage(headers, workspaceId, payload)).json() as Page
}

function updatePage(
  headers: Headers,
  id: string,
  payload: Record<string, unknown>,
) {
  return app.inject({ method: 'PATCH', url: `/pages/${id}`, headers, payload })
}

function archivePage(headers: Headers, id: string) {
  return app.inject({ method: 'DELETE', url: `/pages/${id}`, headers })
}

function restorePage(headers: Headers, id: string) {
  return app.inject({ method: 'POST', url: `/pages/${id}/restore`, headers })
}

async function listArchived(headers: Headers, workspaceId: string) {
  const response = await app.inject({
    method: 'GET',
    url: `/workspaces/${workspaceId}/pages/archived`,
    headers,
  })
  return response
}

async function listPages(headers: Headers, workspaceId: string) {
  const response = await app.inject({
    method: 'GET',
    url: `/workspaces/${workspaceId}/pages`,
    headers,
  })
  return response.json() as Page[]
}

// Workspace com owner e um membro com o papel pedido
async function setup(memberRole: WorkspaceRole = 'editor') {
  const owner = await createUser()
  const member = await createUser()
  const workspaceId = await createWorkspace(owner.headers)
  await addMember(workspaceId, member.user.id, memberRole)
  return { owner, member, workspaceId }
}

beforeAll(async () => {
  await app.ready()
})

afterAll(async () => {
  await app.close()
})

describe('POST /workspaces/:workspaceId/pages', () => {
  it('creates a page with defaults and records the author', async () => {
    const { member: editor, workspaceId } = await setup('editor')
    const response = await createPage(editor.headers, workspaceId)

    expect(response.statusCode).toBe(201)
    expect(response.json()).toMatchObject({
      workspaceId,
      parentId: null,
      title: 'Sem título',
      icon: null,
      position: 0,
      createdBy: editor.user.id,
      archivedAt: null,
    })
    expect(response.json()).not.toHaveProperty('plainText')
  })

  it('creates a subpage', async () => {
    const { owner, workspaceId } = await setup()
    const parent = await createPageOk(owner.headers, workspaceId)
    const response = await createPage(owner.headers, workspaceId, {
      title: 'Filha',
      parentId: parent.id,
    })

    expect(response.statusCode).toBe(201)
    expect(response.json().parentId).toBe(parent.id)
  })

  it('rejects a parent from another workspace with 400', async () => {
    const { owner, workspaceId } = await setup()
    const otherWorkspace = await createWorkspace(owner.headers)
    const foreign = await createPageOk(owner.headers, otherWorkspace)

    const response = await createPage(owner.headers, workspaceId, {
      parentId: foreign.id,
    })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({ message: 'Página pai inválida' })
  })

  it('rejects an archived parent with 400', async () => {
    const { owner, workspaceId } = await setup()
    const parent = await createPageOk(owner.headers, workspaceId)
    await archivePage(owner.headers, parent.id)

    const response = await createPage(owner.headers, workspaceId, {
      parentId: parent.id,
    })

    expect(response.statusCode).toBe(400)
  })

  it('rejects an empty title with 400', async () => {
    const { owner, workspaceId } = await setup()
    const response = await createPage(owner.headers, workspaceId, {
      title: '',
    })

    expect(response.statusCode).toBe(400)
  })

  it('rejects a viewer with 403', async () => {
    const { member: viewer, workspaceId } = await setup('viewer')
    const response = await createPage(viewer.headers, workspaceId)

    expect(response.statusCode).toBe(403)
  })

  it('responds 404 to non-members', async () => {
    const { workspaceId } = await setup()
    const outsider = await createUser()
    const response = await createPage(outsider.headers, workspaceId)

    expect(response.statusCode).toBe(404)
  })

  it('requires authentication', async () => {
    const { workspaceId } = await setup()
    const response = await app.inject({
      method: 'POST',
      url: `/workspaces/${workspaceId}/pages`,
      payload: {},
    })

    expect(response.statusCode).toBe(401)
  })
})

describe('GET /workspaces/:workspaceId/pages', () => {
  it('lists active pages ordered by position, hiding archived ones', async () => {
    const { owner, member: viewer, workspaceId } = await setup('viewer')
    await createPageOk(owner.headers, workspaceId, { title: 'B', position: 2 })
    await createPageOk(owner.headers, workspaceId, { title: 'A', position: 1 })
    const archived = await createPageOk(owner.headers, workspaceId, {
      title: 'Arquivada',
      position: 0,
    })
    await archivePage(owner.headers, archived.id)

    const list = await listPages(viewer.headers, workspaceId)

    expect(list.map((page) => page.title)).toEqual(['A', 'B'])
  })

  it('responds 404 to non-members', async () => {
    const { workspaceId } = await setup()
    const outsider = await createUser()
    const response = await app.inject({
      method: 'GET',
      url: `/workspaces/${workspaceId}/pages`,
      headers: outsider.headers,
    })

    expect(response.statusCode).toBe(404)
  })
})

describe('GET /pages/:id', () => {
  it('returns the page to a viewer', async () => {
    const { owner, member: viewer, workspaceId } = await setup('viewer')
    const page = await createPageOk(owner.headers, workspaceId, {
      title: 'Plano',
    })

    const response = await app.inject({
      method: 'GET',
      url: `/pages/${page.id}`,
      headers: viewer.headers,
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({ id: page.id, title: 'Plano' })
  })

  it('responds 404 to non-members', async () => {
    const { owner, workspaceId } = await setup()
    const page = await createPageOk(owner.headers, workspaceId)
    const outsider = await createUser()

    const response = await app.inject({
      method: 'GET',
      url: `/pages/${page.id}`,
      headers: outsider.headers,
    })

    expect(response.statusCode).toBe(404)
  })

  it('responds 404 for a nonexistent page', async () => {
    const { owner } = await setup()
    const response = await app.inject({
      method: 'GET',
      url: `/pages/${randomUUID()}`,
      headers: owner.headers,
    })

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ message: 'Página não encontrada' })
  })
})

describe('PATCH /pages/:id', () => {
  it('renames and changes the icon', async () => {
    const { owner, member: editor, workspaceId } = await setup('editor')
    const page = await createPageOk(owner.headers, workspaceId)

    const response = await updatePage(editor.headers, page.id, {
      title: 'Novo título',
      icon: '📄',
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({ title: 'Novo título', icon: '📄' })
  })

  it('moves a page under another and back to the root', async () => {
    const { owner, workspaceId } = await setup()
    const parent = await createPageOk(owner.headers, workspaceId)
    const page = await createPageOk(owner.headers, workspaceId)

    const moved = await updatePage(owner.headers, page.id, {
      parentId: parent.id,
    })
    expect(moved.json().parentId).toBe(parent.id)

    const backToRoot = await updatePage(owner.headers, page.id, {
      parentId: null,
    })
    expect(backToRoot.json().parentId).toBeNull()
  })

  it('rejects making a page its own parent', async () => {
    const { owner, workspaceId } = await setup()
    const page = await createPageOk(owner.headers, workspaceId)

    const response = await updatePage(owner.headers, page.id, {
      parentId: page.id,
    })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({
      message: 'Uma página não pode ser filha de si mesma',
    })
  })

  it('rejects moving a page into one of its descendants', async () => {
    const { owner, workspaceId } = await setup()
    const root = await createPageOk(owner.headers, workspaceId)
    const child = await createPageOk(owner.headers, workspaceId, {
      parentId: root.id,
    })
    const grandchild = await createPageOk(owner.headers, workspaceId, {
      parentId: child.id,
    })

    const response = await updatePage(owner.headers, root.id, {
      parentId: grandchild.id,
    })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({
      message: 'Uma página não pode ser movida para dentro de uma descendente',
    })
    const [unchanged] = await db
      .select()
      .from(pages)
      .where(eq(pages.id, root.id))
    expect(unchanged.parentId).toBeNull()
  })

  it('allows moving a page under a sibling subtree that is not its own', async () => {
    const { owner, workspaceId } = await setup()
    const a = await createPageOk(owner.headers, workspaceId)
    const b = await createPageOk(owner.headers, workspaceId)
    const bChild = await createPageOk(owner.headers, workspaceId, {
      parentId: b.id,
    })

    const response = await updatePage(owner.headers, a.id, {
      parentId: bChild.id,
    })

    expect(response.statusCode).toBe(200)
  })

  it('rejects a viewer with 403', async () => {
    const { owner, member: viewer, workspaceId } = await setup('viewer')
    const page = await createPageOk(owner.headers, workspaceId)

    const response = await updatePage(viewer.headers, page.id, {
      title: 'Invasão',
    })

    expect(response.statusCode).toBe(403)
  })

  it('responds 404 to non-members', async () => {
    const { owner, workspaceId } = await setup()
    const page = await createPageOk(owner.headers, workspaceId)
    const outsider = await createUser()

    const response = await updatePage(outsider.headers, page.id, {
      title: 'Invasão',
    })

    expect(response.statusCode).toBe(404)
  })
})

describe('DELETE /pages/:id', () => {
  it('archives the page and its whole subtree without deleting them', async () => {
    const { owner, member: editor, workspaceId } = await setup('editor')
    const root = await createPageOk(owner.headers, workspaceId, {
      title: 'Raiz',
    })
    const child = await createPageOk(owner.headers, workspaceId, {
      parentId: root.id,
    })
    const grandchild = await createPageOk(owner.headers, workspaceId, {
      parentId: child.id,
    })
    await createPageOk(owner.headers, workspaceId, { title: 'Outra' })

    const response = await archivePage(editor.headers, root.id)
    expect(response.statusCode).toBe(204)

    const list = await listPages(owner.headers, workspaceId)
    expect(list.map((page) => page.title)).toEqual(['Outra'])

    // Continuam no banco, só arquivadas
    for (const id of [root.id, child.id, grandchild.id]) {
      const [row] = await db.select().from(pages).where(eq(pages.id, id))
      expect(row.archivedAt).toBeInstanceOf(Date)
    }
  })

  it('keeps the original archive date of subpages archived earlier', async () => {
    const { owner, workspaceId } = await setup()
    const root = await createPageOk(owner.headers, workspaceId)
    const child = await createPageOk(owner.headers, workspaceId, {
      parentId: root.id,
    })
    await archivePage(owner.headers, child.id)
    const [before] = await db.select().from(pages).where(eq(pages.id, child.id))

    await archivePage(owner.headers, root.id)

    const [after] = await db.select().from(pages).where(eq(pages.id, child.id))
    expect(after.archivedAt).toEqual(before.archivedAt)
  })

  it('rejects a viewer with 403', async () => {
    const { owner, member: viewer, workspaceId } = await setup('viewer')
    const page = await createPageOk(owner.headers, workspaceId)

    const response = await archivePage(viewer.headers, page.id)

    expect(response.statusCode).toBe(403)
  })

  it('responds 404 for a nonexistent page', async () => {
    const { owner } = await setup()
    const response = await archivePage(owner.headers, randomUUID())

    expect(response.statusCode).toBe(404)
  })
})

describe('GET /workspaces/:workspaceId/pages/archived', () => {
  it('lists only archived pages, most recently archived first', async () => {
    const { owner, member: viewer, workspaceId } = await setup('viewer')
    const first = await createPageOk(owner.headers, workspaceId, {
      title: 'Primeira',
    })
    const second = await createPageOk(owner.headers, workspaceId, {
      title: 'Segunda',
    })
    await createPageOk(owner.headers, workspaceId, { title: 'Ativa' })
    await archivePage(owner.headers, first.id)
    await archivePage(owner.headers, second.id)

    const response = await listArchived(viewer.headers, workspaceId)

    expect(response.statusCode).toBe(200)
    expect(response.json().map((page: Page) => page.title)).toEqual([
      'Segunda',
      'Primeira',
    ])
  })

  it('responds 404 to non-members', async () => {
    const { workspaceId } = await setup()
    const outsider = await createUser()

    const response = await listArchived(outsider.headers, workspaceId)

    expect(response.statusCode).toBe(404)
  })
})

describe('POST /pages/:id/restore', () => {
  it('restores the page together with the subpages archived with it', async () => {
    const { owner, member: editor, workspaceId } = await setup('editor')
    const root = await createPageOk(owner.headers, workspaceId, {
      title: 'Raiz',
    })
    const child = await createPageOk(owner.headers, workspaceId, {
      title: 'Filha',
      parentId: root.id,
    })
    await createPageOk(owner.headers, workspaceId, {
      title: 'Neta',
      parentId: child.id,
    })
    await archivePage(owner.headers, root.id)

    const response = await restorePage(editor.headers, root.id)

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({ id: root.id, archivedAt: null })
    const titles = (await listPages(owner.headers, workspaceId))
      .map((page) => page.title)
      .sort()
    expect(titles).toEqual(['Filha', 'Neta', 'Raiz'])
  })

  it('leaves in the trash a subpage that was archived separately before', async () => {
    const { owner, workspaceId } = await setup()
    const root = await createPageOk(owner.headers, workspaceId, {
      title: 'Raiz',
    })
    const discarded = await createPageOk(owner.headers, workspaceId, {
      title: 'Descartada antes',
      parentId: root.id,
    })
    await createPageOk(owner.headers, workspaceId, {
      title: 'Filha',
      parentId: root.id,
    })
    await archivePage(owner.headers, discarded.id)
    await archivePage(owner.headers, root.id)

    await restorePage(owner.headers, root.id)

    const active = (await listPages(owner.headers, workspaceId))
      .map((page) => page.title)
      .sort()
    expect(active).toEqual(['Filha', 'Raiz'])
    const trash = (await listArchived(owner.headers, workspaceId)).json()
    expect(trash.map((page: Page) => page.title)).toEqual(['Descartada antes'])
  })

  it('moves the page to the root when its parent is still archived', async () => {
    const { owner, workspaceId } = await setup()
    const parent = await createPageOk(owner.headers, workspaceId)
    const child = await createPageOk(owner.headers, workspaceId, {
      parentId: parent.id,
    })
    await archivePage(owner.headers, parent.id)

    const response = await restorePage(owner.headers, child.id)

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({ parentId: null, archivedAt: null })
    const [stillArchived] = await db
      .select()
      .from(pages)
      .where(eq(pages.id, parent.id))
    expect(stillArchived.archivedAt).toBeInstanceOf(Date)
  })

  it('keeps the parent when the parent is active', async () => {
    const { owner, workspaceId } = await setup()
    const parent = await createPageOk(owner.headers, workspaceId)
    const child = await createPageOk(owner.headers, workspaceId, {
      parentId: parent.id,
    })
    await archivePage(owner.headers, child.id)

    const response = await restorePage(owner.headers, child.id)

    expect(response.json()).toMatchObject({
      parentId: parent.id,
      archivedAt: null,
    })
  })

  it('is idempotent for a page that is not archived', async () => {
    const { owner, workspaceId } = await setup()
    const page = await createPageOk(owner.headers, workspaceId)

    const response = await restorePage(owner.headers, page.id)

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({ id: page.id, archivedAt: null })
  })

  it('rejects a viewer with 403', async () => {
    const { owner, member: viewer, workspaceId } = await setup('viewer')
    const page = await createPageOk(owner.headers, workspaceId)
    await archivePage(owner.headers, page.id)

    const response = await restorePage(viewer.headers, page.id)

    expect(response.statusCode).toBe(403)
  })

  it('responds 404 for a nonexistent page', async () => {
    const { owner } = await setup()
    const response = await restorePage(owner.headers, randomUUID())

    expect(response.statusCode).toBe(404)
  })
})

describe('tree consistency', () => {
  it('rejects editing an archived page with 400', async () => {
    const { owner, workspaceId } = await setup()
    const page = await createPageOk(owner.headers, workspaceId)
    await archivePage(owner.headers, page.id)

    const response = await updatePage(owner.headers, page.id, {
      title: 'Editada na lixeira',
    })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({
      message: 'Página arquivada: restaure antes de editar',
    })
  })

  it('never creates a cycle, even with concurrent moves', async () => {
    const { owner, workspaceId } = await setup()
    const a = await createPageOk(owner.headers, workspaceId)
    const b = await createPageOk(owner.headers, workspaceId)

    // Uma "outra requisição" segura o lock da árvore e move A para dentro de B,
    // sem fazer commit. Enquanto isso, a API tenta mover B para dentro de A.
    // Com o lock, a API espera, vê A dentro de B e recusa o ciclo.
    // Sem o lock, ela não veria a mudança ainda não gravada e aceitaria.
    const { pending } = await withTreeLock(workspaceId, async (tx) => {
      await tx.update(pages).set({ parentId: b.id }).where(eq(pages.id, a.id))
      const pending = updatePage(owner.headers, b.id, { parentId: a.id })
      await sleep(300) // dá tempo da API chegar no lock
      return { pending } // dentro de um objeto para não esperar antes do commit
    })

    const response = await pending
    expect(response.statusCode).toBe(400)

    const [bAfter] = await db.select().from(pages).where(eq(pages.id, b.id))
    expect(bAfter.parentId).toBeNull()
  })
})
