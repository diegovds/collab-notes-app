import { and, eq, getTableName, inArray, is, sql } from 'drizzle-orm'
import { PgTable } from 'drizzle-orm/pg-core'
import * as Y from 'yjs'
import { countCharacters } from '../../lib/count-characters.js'
import { hashPassword } from '../../lib/hash.js'
import { generateToken, hashToken } from '../../lib/token.js'
import { extractPlainText } from '../../modules/collab/shared-doc.js'
import * as membersRepository from '../../modules/members/members.repository.js'
import * as pagesRepository from '../../modules/pages/pages.repository.js'
import * as shareLinksRepository from '../../modules/share-links/share-links.repository.js'
import * as snapshotsRepository from '../../modules/snapshots/snapshots.repository.js'
import { createUser } from '../../modules/users/users.repository.js'
import * as workspacesRepository from '../../modules/workspaces/workspaces.repository.js'
import { db } from '../client.js'
import * as schema from '../schema/index.js'
import { buildDoc } from './blocks.js'
import {
  type Age,
  HISTORY_AGES,
  historyBlocks,
  PASSWORD,
  type PageSpec,
  USERS,
  type UserKey,
  WORKSPACES,
} from './data.js'

/**
 * Seed de desenvolvimento (fora do documento). Apaga TODOS os dados do app e
 * grava o cenário de `data.ts` de novo: rodar outra vez sempre volta ao mesmo
 * estado (com ids, tokens e datas novos; as datas são relativas a agora).
 *
 * Cria tudo pelas funções dos repositórios, como a API faz (o dono entra junto
 * com o workspace, arquivar leva as subpáginas, etc.). Depois só ajusta as
 * datas com UPDATE: a API sempre grava "agora", e o cenário precisa de membros
 * antigos, páginas arquivadas há dias e versões espalhadas no tempo.
 *
 * Não é uma transação só (os repositórios gravam direto no `db`): se falhar
 * no meio, rode de novo, que o reset apaga o que ficou.
 */

export type SeedSummary = {
  password: string
  users: { name: string; email: string }[]
  workspaces: { name: string; members: number; pages: number }[]
  shareLinks: { page: string; label: string; token: string }[]
  counts: Record<string, number>
}

const MS = { minute: 60_000, hour: 3_600_000, day: 86_400_000 }

const toMs = ({ days = 0, hours = 0, minutes = 0 }: Age) =>
  days * MS.day + hours * MS.hour + minutes * MS.minute

/** Todas as tabelas do app, lidas do schema (as das migrations ficam de fora). */
export function appTables() {
  return (Object.values(schema) as unknown[])
    .filter((value): value is PgTable => is(value, PgTable))
    .map((table) => getTableName(table))
}

/** Apaga todos os dados do app numa transação. */
async function reset() {
  await db.transaction(async (tx) => {
    // Se a API estiver segurando alguma tabela (ex.: gravando uma página
    // aberta), falha em 5 s em vez de ficar esperando
    await tx.execute(sql`set local lock_timeout = '5s'`)
    const tables = appTables().map((name) => sql.identifier(name))
    await tx.execute(
      sql`truncate ${sql.join(tables, sql`, `)} restart identity cascade`,
    )
  })
}

/**
 * Grava uma versão pelo repositório e a move para o passado. A recém-criada é
 * a mais recente da página (as anteriores já foram para o passado).
 */
async function createSnapshotAt(pageId: string, doc: Y.Doc, at: Date) {
  await snapshotsRepository.create(
    pageId,
    Y.encodeStateAsUpdate(doc),
    countCharacters(extractPlainText(doc)),
  )
  const latest = db
    .select({ id: schema.pageSnapshots.id })
    .from(schema.pageSnapshots)
    .where(eq(schema.pageSnapshots.pageId, pageId))
    .orderBy(sql`${schema.pageSnapshots.createdAt} desc`)
    .limit(1)
  await db
    .update(schema.pageSnapshots)
    .set({ createdAt: at })
    .where(inArray(schema.pageSnapshots.id, latest))
}

export async function runSeed(now = new Date()): Promise<SeedSummary> {
  const ago = (age: Age) => new Date(now.getTime() - toMs(age))
  const daysAgo = (days: number) => ago({ days })

  // Hash uma vez só (bcrypt é lento); a mesma senha para todos
  const password = await hashPassword(PASSWORD)

  const summary: SeedSummary = {
    password: PASSWORD,
    users: Object.values(USERS).map(({ name, email }) => ({ name, email })),
    workspaces: [],
    shareLinks: [],
    counts: {},
  }
  const counts = {
    users: 0,
    workspaces: 0,
    members: 0,
    pages: 0,
    archivedPages: 0,
    snapshots: 0,
    shareLinks: 0,
  }

  await reset()

  const userIds = {} as Record<UserKey, string>
  for (const [key, user] of Object.entries(USERS)) {
    const created = await createUser({
      name: user.name,
      email: user.email,
      password,
      createdAt: daysAgo(user.daysAgo),
      updatedAt: daysAgo(user.daysAgo),
    })
    userIds[key as UserKey] = created.id
    counts.users++
  }

  for (const spec of WORKSPACES) {
    const created = daysAgo(spec.daysAgo)
    const workspace = await workspacesRepository.createWithOwner({
      name: spec.name,
      ownerId: userIds[spec.createdBy],
    })
    const workspaceId = workspace.id
    await db
      .update(schema.workspaces)
      .set({ createdAt: created, updatedAt: created })
      .where(eq(schema.workspaces.id, workspaceId))
    counts.workspaces++

    // O criador já entrou como owner no createWithOwner
    for (const [user, role, since] of spec.members) {
      if (user === spec.createdBy) {
        if (role !== 'owner') {
          throw new Error(`${spec.name}: quem cria o workspace é owner`)
        }
      } else {
        await membersRepository.add(workspaceId, userIds[user], role)
      }
      await db
        .update(schema.workspaceMembers)
        .set({ createdAt: daysAgo(since) })
        .where(
          and(
            eq(schema.workspaceMembers.workspaceId, workspaceId),
            eq(schema.workspaceMembers.userId, userIds[user]),
          ),
        )
      counts.members++
    }

    let pageCount = 0
    const toArchive: { id: string; age: Age }[] = []

    // Pais antes das filhas; posições 0, 1, 2… entre irmãs
    const addPages = async (specs: PageSpec[], parentId: string | null) => {
      for (const [position, pageSpec] of specs.entries()) {
        // Página com histórico longo nasce antes da versão mais antiga
        const createdAt = pageSpec.longHistory
          ? daysAgo(60)
          : new Date(
              Math.min(now.getTime() - MS.day * 7, created.getTime() + MS.day),
            )
        const doc = pageSpec.blocks ? buildDoc(pageSpec.blocks) : null

        const page = await pagesRepository.create({
          workspaceId,
          parentId,
          title: pageSpec.title,
          icon: pageSpec.icon ?? null,
          position,
          plainText: doc ? extractPlainText(doc) : '',
          createdBy: userIds[pageSpec.createdBy],
          createdAt,
        })
        pageCount++
        if (pageSpec.archived)
          toArchive.push({ id: page.id, age: pageSpec.archived })

        if (pageSpec.blocks && pageSpec.longHistory) {
          for (const [index, age] of HISTORY_AGES.entries()) {
            const blocks = historyBlocks(
              pageSpec.blocks,
              HISTORY_AGES.length - 1 - index,
              HISTORY_AGES.length,
            )
            await createSnapshotAt(page.id, buildDoc(blocks), ago(age))
            counts.snapshots++
          }
        } else if (doc) {
          // Uma versão só: o conteúdo atual (a base que o collab carrega).
          // Na lixeira, a data dela vira a do arquivamento (mais abaixo)
          await createSnapshotAt(page.id, doc, ago({ hours: 1 }))
          counts.snapshots++
        }

        for (const link of pageSpec.shareLinks ?? []) {
          const token = generateToken()
          await shareLinksRepository.create({
            pageId: page.id,
            tokenHash: hashToken(token),
            role: link.role,
            // Validade negativa: o link já nasce expirado (a API não deixa)
            expiresAt:
              link.expiresInHours === undefined
                ? null
                : new Date(now.getTime() + link.expiresInHours * MS.hour),
            createdBy: userIds[link.createdBy],
            createdAt: ago({ days: 1 }),
          })
          summary.shareLinks.push({
            page: pageSpec.title,
            label: link.label,
            token,
          })
          counts.shareLinks++
        }

        if (pageSpec.children) await addPages(pageSpec.children, page.id)
      }
    }
    await addPages(spec.pages, null)

    // Arquiva pelo repositório (leva as subpáginas junto), da mais antiga
    // para a mais nova: assim uma filha arquivada antes do pai fica com a
    // própria data, e o pai só leva as que ainda estavam ativas
    toArchive.sort((a, b) => toMs(b.age) - toMs(a.age))
    for (const { id, age } of toArchive) {
      const archivedIds = await pagesRepository.archive(id)
      const archivedAt = ago(age)
      await db
        .update(schema.pages)
        .set({ archivedAt, updatedAt: archivedAt })
        .where(inArray(schema.pages.id, archivedIds))
      await db
        .update(schema.pageSnapshots)
        .set({ createdAt: archivedAt })
        .where(inArray(schema.pageSnapshots.pageId, archivedIds))
      counts.archivedPages += archivedIds.length
    }

    counts.pages += pageCount
    summary.workspaces.push({
      name: spec.name,
      members: spec.members.length,
      pages: pageCount,
    })
  }

  summary.counts = counts
  return summary
}
