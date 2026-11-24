import {
  index,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'
import { pages } from './pages.js'
import { users } from './users.js'

export const shareRole = pgEnum('share_role', ['editor', 'viewer'])

export const shareLinks = pgTable(
  'share_links',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    pageId: uuid('page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
    role: shareRole('role').notNull().default('viewer'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    createdBy: uuid('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  // Fora do documento: listagem por página e cascade ao apagar páginas;
  // created_by para o set null ao excluir conta
  (t) => [
    index('share_links_page_idx').on(t.pageId),
    index('share_links_created_by_idx').on(t.createdBy),
  ],
)
