import { count, eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import { buildApp } from '../../app.js'
import { EDITOR_FRAGMENT } from '../../modules/collab/shared-doc.js'
import { cleanupOldSnapshots } from '../../modules/snapshots/snapshots.service.js'
import { db } from '../client.js'
import {
  pageSnapshots,
  pages,
  shareLinks,
  users,
  workspaceMembers,
  workspaces,
} from '../schema/index.js'
import { PASSWORD } from './data.js'
import { runSeed, type SeedSummary } from './index.js'

// O seed apaga todas as tabelas: este arquivo roda sozinho (fileParallelism:
// false), e os outros criam os próprios dados
const app = buildApp()
let summary: SeedSummary

async function login(email: string) {
  const response = await app.inject({
    method: 'POST',
    url: '/users/login',
    payload: { email, password: PASSWORD },
  })
  const cookie = response.cookies.find((c) => c.name === 'cn_access')
  return { response, headers: { cookie: `cn_access=${cookie?.value}` } }
}

async function pageByTitle(title: string) {
  const [page] = await db.select().from(pages).where(eq(pages.title, title))
  return page
}

const tokenOf = (label: string) =>
  summary.shareLinks.find((link) => link.label.startsWith(label))?.token

beforeAll(async () => {
  await app.ready()
  await runSeed() // um seed antes, para provar que rodar de novo reseta
  summary = await runSeed()
})

afterAll(async () => {
  await app.close()
})

describe('seed', () => {
  it('resets the database on every run (same counts, no leftovers)', async () => {
    const tables = {
      users,
      workspaces,
      members: workspaceMembers,
      pages,
      snapshots: pageSnapshots,
      shareLinks,
    }
    for (const [key, table] of Object.entries(tables)) {
      const [row] = await db.select({ n: count() }).from(table)
      expect(row.n, key).toBe(summary.counts[key])
    }
  })

  it('logs in every account with the seed password', async () => {
    for (const user of summary.users) {
      const { response } = await login(user.email)
      expect(response.statusCode, user.email).toBe(200)
    }
  })

  it('stores page content in the BlockNote format the editor reads', async () => {
    const [row] = await db
      .select({ state: pageSnapshots.state })
      .from(pageSnapshots)
      .innerJoin(pages, eq(pages.id, pageSnapshots.pageId))
      .where(eq(pages.title, 'Visão geral'))
    const doc = new Y.Doc()
    Y.applyUpdate(doc, row.state)
    const group = doc.getXmlFragment(EDITOR_FRAGMENT).get(0) as Y.XmlElement
    expect(group.nodeName).toBe('blockGroup')
    const container = group.get(0) as Y.XmlElement
    expect(container.nodeName).toBe('blockContainer')
    expect(container.getAttribute('id')).toBeTruthy()
    expect((container.get(0) as Y.XmlElement).nodeName).toBe('paragraph')

    const page = await pageByTitle('Visão geral')
    expect(page.plainText).toContain('O Atlas reúne o planejamento')
  })

  it('keeps every snapshot through the staggered retention cleanup', async () => {
    const [before] = await db.select({ n: count() }).from(pageSnapshots)
    expect(await cleanupOldSnapshots()).toBe(0)
    const [after] = await db.select({ n: count() }).from(pageSnapshots)
    expect(after.n).toBe(before.n)
  })

  it('paginates the long history of Planejamento Q1 (30 versions)', async () => {
    const { headers } = await login('ana@example.com')
    const q1 = await pageByTitle('Planejamento Q1')
    const first = await app.inject({
      method: 'GET',
      url: `/pages/${q1.id}/snapshots?limit=20`,
      headers,
    })
    expect(first.statusCode).toBe(200)
    expect(first.json().items).toHaveLength(20)
    expect(first.json().nextCursor).toBeTruthy()
    const second = await app.inject({
      method: 'GET',
      url: `/pages/${q1.id}/snapshots?limit=20&cursor=${first.json().nextCursor}`,
      headers,
    })
    expect(second.json().items).toHaveLength(10)
    expect(second.json().nextCursor).toBeNull()

    // Onboarding não tem versões
    const onboarding = await pageByTitle('Onboarding')
    const empty = await app.inject({
      method: 'GET',
      url: `/pages/${onboarding.id}/snapshots`,
      headers,
    })
    expect(empty.json().items).toHaveLength(0)
  })

  it('covers the three account-deletion cases for Ana', async () => {
    const { headers } = await login('ana@example.com')
    const response = await app.inject({
      method: 'GET',
      url: '/users/deletion-check',
      headers,
    })
    const body = response.json()
    expect(
      body.deletedWithAccount.map((w: { name: string }) => w.name),
    ).toEqual(['Diário pessoal'])
    expect(body.needsNewOwner.map((w: { name: string }) => w.name)).toEqual([
      'Estúdio Ribeiro',
    ])
    // Produto Atlas tem outro owner: não aparece (ela só sai)
  })

  it('fills the trash, including a page whose parent is also archived', async () => {
    const { headers } = await login('ana@example.com')
    const atlas = (
      await db
        .select()
        .from(workspaces)
        .where(eq(workspaces.name, 'Produto Atlas'))
    )[0]
    const trash = await app.inject({
      method: 'GET',
      url: `/workspaces/${atlas.id}/pages/archived`,
      headers,
    })
    const titles = trash.json().map((page: { title: string }) => page.title)
    expect(titles).toEqual(
      expect.arrayContaining([
        'Rascunhos antigos',
        'Ideia descartada',
        'Brainstorm de nomes',
        'Roadmap 2026',
        'Planejamento Q4 2026',
      ]),
    )

    // A filha arquivada antes do pai volta para a raiz ao restaurar
    const q4 = await pageByTitle('Planejamento Q4 2026')
    const restored = await app.inject({
      method: 'POST',
      url: `/pages/${q4.id}/restore`,
      headers,
    })
    expect(restored.statusCode).toBe(200)
    expect((await pageByTitle('Planejamento Q4 2026')).parentId).toBeNull()
  })

  it('creates active, expired and archived-page share links', async () => {
    const ticket = (token: string | undefined) =>
      app.inject({ method: 'POST', url: `/share/${token}/ticket` })

    expect((await ticket(tokenOf('leitor, sem validade'))).statusCode).toBe(200)
    expect(
      (await ticket(tokenOf('editor, expira em 3 dias'))).json().role,
    ).toBe('editor')
    expect((await ticket(tokenOf('leitor, expirado'))).statusCode).toBe(404)
    expect(
      (await ticket(tokenOf('leitor, página na lixeira'))).statusCode,
    ).toBe(404)
  })

  it('leaves Carlos without workspaces and Novo projeto without pages', async () => {
    const { headers } = await login('carlos@example.com')
    const list = await app.inject({
      method: 'GET',
      url: '/workspaces',
      headers,
    })
    expect(list.json()).toEqual([])

    const anaHeaders = (await login('ana@example.com')).headers
    const mine = await app.inject({
      method: 'GET',
      url: '/workspaces',
      headers: anaHeaders,
    })
    const byName = Object.fromEntries(
      mine
        .json()
        .map((w: { name: string; role: string; id: string }) => [w.name, w]),
    )
    expect(byName['Produto Atlas'].role).toBe('owner')
    expect(byName['Pesquisa UX'].role).toBe('editor')
    expect(byName['Clientes Sul'].role).toBe('viewer')
    const empty = await app.inject({
      method: 'GET',
      url: `/workspaces/${byName['Novo projeto'].id}/pages`,
      headers: anaHeaders,
    })
    expect(empty.json()).toEqual([])
  })
})
