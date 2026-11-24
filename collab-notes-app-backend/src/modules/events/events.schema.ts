import { z } from 'zod'

export const workspaceParamsSchema = z.object({ workspaceId: z.uuid() })
export const eventsQuerySchema = z.object({ ticket: z.string() })

export const eventsTicketResponseSchema = z.object({
  ticket: z.string(),
  expiresIn: z.number().describe('Validade em segundos'),
})
