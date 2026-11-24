import { z } from 'zod'

export const workspaceParamsSchema = z.object({ id: z.uuid() })

export const createWorkspaceSchema = z.object({
  name: z.string().min(1).max(120),
})

export const updateWorkspaceSchema = createWorkspaceSchema

export const workspaceResponseSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  ownerId: z
    .uuid()
    .nullable()
    .describe('Quem criou (null se a conta foi excluída)'),
  role: z.enum(['owner', 'editor', 'viewer']), // papel de quem fez a requisição
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const workspaceListResponseSchema = z.array(workspaceResponseSchema)

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>
export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>
