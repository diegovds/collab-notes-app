import {
  bigint,
  index,
  integer,
  pgTable,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'
import { bytea } from './custom-types.js'
import { pages } from './pages.js'

// Log de updates do Yjs ainda não compactados
export const pageUpdates = pgTable(
  'page_updates',
  {
    id: bigint('id', { mode: 'number' })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    pageId: uuid('page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    update: bytea('update').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index('page_updates_page_idx').on(t.pageId, t.id)],
)

// Estado completo compactado. Também serve de histórico de versões.
export const pageSnapshots = pgTable(
  'page_snapshots',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    pageId: uuid('page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    state: bytea('state').notNull(),
    // Caracteres do texto da versão (o mesmo texto de pages.plain_text), para
    // o Histórico mostrar quanto mudou. null: versão gravada antes da coluna
    // existir e ainda não preenchida (npm run db:backfill-text-length)
    textLength: integer('text_length'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index('page_snapshots_page_idx').on(t.pageId, t.createdAt)],
)
