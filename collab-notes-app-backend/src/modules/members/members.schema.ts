import { z } from 'zod'
import { userEmailSchema } from '../users/users.schema.js'

const roleSchema = z.enum(['owner', 'editor', 'viewer'])

export const workspaceParamsSchema = z.object({ workspaceId: z.uuid() })
export const memberParamsSchema = z.object({
  workspaceId: z.uuid(),
  userId: z.uuid(),
})

export const addMemberSchema = z.object({
  email: userEmailSchema, // mesmo formato do cadastro

  role: roleSchema.default('viewer'),
})

export const updateMemberSchema = z.object({ role: roleSchema })

export const memberResponseSchema = z.object({
  userId: z.uuid(),
  name: z.string(),
  email: z.string(),
  role: roleSchema,
  createdAt: z.date(),
})

export const memberListResponseSchema = z.array(memberResponseSchema)

export type AddMemberInput = z.infer<typeof addMemberSchema>
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>
