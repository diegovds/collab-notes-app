import { z } from 'zod'

export const workspaceParamsSchema = z.object({ workspaceId: z.uuid() })
export const pageParamsSchema = z.object({ id: z.uuid() })

export const createPageSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  icon: z.string().max(32).nullable().optional(),
  parentId: z.uuid().nullable().optional(),
  position: z.number().optional(),
})

export const updatePageSchema = createPageSchema

export const pageResponseSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  parentId: z.uuid().nullable(),
  title: z.string(),
  icon: z.string().nullable(),
  position: z.number(),
  createdBy: z.uuid().nullable(),
  archivedAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const pageListResponseSchema = z.array(pageResponseSchema)

export type CreatePageInput = z.infer<typeof createPageSchema>
export type UpdatePageInput = z.infer<typeof updatePageSchema>
