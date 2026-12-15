import { and, desc, eq, sql } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { pageSnapshots } from '../../db/schema/index.js'
import type { withTreeLock } from '../pages/pages.repository.js'

type Transaction = Parameters<Parameters<typeof withTreeLock>[1]>[0]
type Executor = typeof db | Transaction

export type SnapshotCursor = { createdAt: string; id: string }

/**
 * Versões mais recentes primeiro, sem o estado binário. Paginação por cursor
 * (created_at, id), sem OFFSET: o custo não cresce com a página pedida.
 * O created_at do cursor vai como texto com microssegundos; um Date do JS
 * só tem milissegundos e faria pular ou repetir linhas.
 */
export function listByPage(
  pageId: string,
  limit: number,
  cursor: SnapshotCursor | null,
) {
  return db
    .select({
      id: pageSnapshots.id,
      pageId: pageSnapshots.pageId,
      size: sql<number>`octet_length(${pageSnapshots.state})::int`,
      characters: pageSnapshots.textLength,
      createdAt: pageSnapshots.createdAt,
      cursorAt: sql<string>`to_char(${pageSnapshots.createdAt} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
    })
    .from(pageSnapshots)
    .where(
      and(
        eq(pageSnapshots.pageId, pageId),
        cursor
          ? sql`(${pageSnapshots.createdAt}, ${pageSnapshots.id}) < (${cursor.createdAt}::timestamptz, ${cursor.id}::uuid)`
          : undefined,
      ),
    )
    .orderBy(desc(pageSnapshots.createdAt), desc(pageSnapshots.id))
    .limit(limit)
}

// Fora do documento: uma versão com o conteúdo, para a prévia
export async function findById(id: string, pageId: string) {
  const [snapshot] = await db
    .select({
      id: pageSnapshots.id,
      pageId: pageSnapshots.pageId,
      size: sql<number>`octet_length(${pageSnapshots.state})::int`,
      characters: pageSnapshots.textLength,
      createdAt: pageSnapshots.createdAt,
      state: pageSnapshots.state,
    })
    .from(pageSnapshots)
    .where(and(eq(pageSnapshots.id, id), eq(pageSnapshots.pageId, pageId)))
  return snapshot ?? null
}

// Filtra pela página também: um snapshot de outra página responde 404
export async function findState(id: string, pageId: string) {
  const [snapshot] = await db
    .select({ state: pageSnapshots.state })
    .from(pageSnapshots)
    .where(and(eq(pageSnapshots.id, id), eq(pageSnapshots.pageId, pageId)))
  return snapshot?.state ?? null
}

// textLength: caracteres do texto da versão (countCharacters de lib)
export async function create(
  pageId: string,
  state: Uint8Array,
  textLength: number,
  executor: Executor = db,
) {
  await executor.insert(pageSnapshots).values({ pageId, state, textLength })
}

/**
 * Retenção escalonada. Para cada página, mantém:
 * - tudo das últimas 24 h;
 * - de 1 a 7 dias: o mais recente de cada hora;
 * - de 7 a 30 dias: o mais recente de cada dia;
 * - depois: o mais recente de cada semana;
 * O mais recente de todos (é dele que o collab carrega a página) nunca sai:
 * ele é, por definição, o mais recente da própria faixa. As faixas são em UTC;
 * o prefixo h:/d:/w: impede que a hora 00:00 e o dia se confundam. Apaga no máximo `batchSize` por chamada, para manter
 * a transação curta; quem chama repete até voltar 0.
 */
export async function deleteOutsideRetention(now: Date, batchSize: number) {
  const result = await db.execute(sql`
    with candidates as (
      select s.id, s.page_id, s.created_at,
        case
          when s.created_at >= ${now}::timestamptz - interval '7 days'
            then 'h:' || date_trunc('hour', s.created_at, 'UTC')
          when s.created_at >= ${now}::timestamptz - interval '30 days'
            then 'd:' || date_trunc('day', s.created_at, 'UTC')
          else 'w:' || date_trunc('week', s.created_at, 'UTC')
        end as bucket
      from ${pageSnapshots} s
      where s.created_at < ${now}::timestamptz - interval '1 day'
    ),
    ranked as (
      select id, page_id, row_number() over (
        partition by page_id, bucket order by created_at desc, id desc
      ) as position_in_bucket
      from candidates
    ),
    doomed as (
      select id from ranked where position_in_bucket > 1 limit ${batchSize}
    )
    delete from ${pageSnapshots} where id in (select id from doomed)
  `)
  return result.rowCount ?? 0
}
