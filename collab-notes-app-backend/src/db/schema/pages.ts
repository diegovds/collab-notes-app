import {
  type AnyPgColumn,
  doublePrecision,
  index,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'
import { users } from './users.js'
import { workspaces } from './workspaces.js'

export const pages = pgTable(
  'pages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    parentId: uuid('parent_id').references((): AnyPgColumn => pages.id, {
      onDelete: 'cascade',
    }),
    title: varchar('title', { length: 255 }).notNull().default('Sem título'),
    icon: varchar('icon', { length: 32 }),
    // double permite inserir entre duas páginas sem renumerar as outras
    position: doublePrecision('position').notNull().default(0),
    plainText: text('plain_text').notNull().default(''), // para busca
    createdBy: uuid('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index('pages_workspace_parent_idx').on(t.workspaceId, t.parentId),
    // Fora do documento: a subárvore (CTE recursiva) busca filhas por
    // parent_id sem filtrar workspace; sem índice, lê a tabela inteira
    index('pages_parent_idx').on(t.parentId),
    index('pages_created_by_idx').on(t.createdBy), // set null ao excluir conta
  ],
)
