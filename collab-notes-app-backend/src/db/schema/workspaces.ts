import {
  index,
  pgEnum,
  pgTable,
  primaryKey,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'
import { users } from './users.js'

export const workspaceRole = pgEnum('workspace_role', [
  'owner',
  'editor',
  'viewer',
])

export const workspaces = pgTable(
  'workspaces',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 120 }).notNull(),
    // Fora do documento: só registra quem CRIOU. Quem manda é o papel owner
    // em workspace_members (pode haver vários, e o criador pode ter saído).
    // set null: excluir a conta do criador não leva o workspace junto.
    ownerId: uuid('owner_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  // Fora do documento: cascade ao excluir a conta do dono
  (t) => [index('workspaces_owner_idx').on(t.ownerId)],
)

export const workspaceMembers = pgTable(
  'workspace_members',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: workspaceRole('role').notNull().default('viewer'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.workspaceId, t.userId] }),
    // Fora do documento: a PK começa por workspace_id e não serve para
    // "workspaces deste usuário" (GET /workspaces)
    index('workspace_members_user_idx').on(t.userId),
  ],
)
