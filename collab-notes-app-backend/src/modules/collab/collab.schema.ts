import { z } from 'zod'

export const ticketBodySchema = z.object({ pageId: z.uuid() })

export const ticketResponseSchema = z.object({
  ticket: z.string(),
  expiresIn: z.number().describe('Validade em segundos'),
})

export const collabParamsSchema = z.object({ pageId: z.uuid() })
export const collabQuerySchema = z.object({ ticket: z.string() })
