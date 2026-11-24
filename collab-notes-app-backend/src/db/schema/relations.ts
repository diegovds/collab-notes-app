import { relations } from 'drizzle-orm'
import { pageSnapshots, pageUpdates } from './page-content.js'
import { pages } from './pages.js'
import { refreshTokens } from './refresh-tokens.js'
import { shareLinks } from './share-links.js'
import { users } from './users.js'
import { workspaceMembers, workspaces } from './workspaces.js'

export const usersRelations = relations(users, ({ many }) => ({
  memberships: many(workspaceMembers),
  refreshTokens: many(refreshTokens),
}))

export const refreshTokensRelations = relations(refreshTokens, ({ one }) => ({
  user: one(users, { fields: [refreshTokens.userId], references: [users.id] }),
}))

export const workspacesRelations = relations(workspaces, ({ one, many }) => ({
  owner: one(users, { fields: [workspaces.ownerId], references: [users.id] }),
  members: many(workspaceMembers),
  pages: many(pages),
}))

export const workspaceMembersRelations = relations(
  workspaceMembers,
  ({ one }) => ({
    workspace: one(workspaces, {
      fields: [workspaceMembers.workspaceId],
      references: [workspaces.id],
    }),
    user: one(users, {
      fields: [workspaceMembers.userId],
      references: [users.id],
    }),
  }),
)

export const pagesRelations = relations(pages, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [pages.workspaceId],
    references: [workspaces.id],
  }),
  parent: one(pages, {
    fields: [pages.parentId],
    references: [pages.id],
    relationName: 'page_tree',
  }),
  children: many(pages, { relationName: 'page_tree' }),
  updates: many(pageUpdates),
  snapshots: many(pageSnapshots),
  shareLinks: many(shareLinks),
}))
