import { bigint, index, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core'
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
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index('page_snapshots_page_idx').on(t.pageId, t.createdAt)],
)
