import { z } from 'zod'

export const pageParamsSchema = z.object({ id: z.uuid() })
export const shareLinkParamsSchema = z.object({ id: z.uuid() })
export const shareTokenParamsSchema = z.object({ token: z.string().min(1) })

export const createShareLinkSchema = z.object({
  role: z.enum(['editor', 'viewer']).default('viewer'),
  // Sem data = não expira
  expiresAt: z.iso
    .datetime({ offset: true })
    .nullable()
    .optional()
    .describe('ISO 8601. Sem valor, o link não expira.'),
})

export const shareLinkResponseSchema = z.object({
  id: z.uuid(),
  pageId: z.uuid(),
  role: z.enum(['editor', 'viewer']),
  expiresAt: z.date().nullable(),
  createdBy: z.uuid().nullable(),
  createdAt: z.date(),
})

export const shareLinkListResponseSchema = z.array(shareLinkResponseSchema)

// O token puro só aparece aqui, uma única vez
export const createdShareLinkResponseSchema = shareLinkResponseSchema.extend({
  token: z.string().describe('Mostrado uma única vez; guarde o link'),
})

export const shareTicketResponseSchema = z.object({
  ticket: z.string(),
  expiresIn: z.number().describe('Validade em segundos'),
  pageId: z.uuid(),
  role: z.enum(['editor', 'viewer']),
  title: z.string(),
  icon: z.string().nullable(),
})

export type CreateShareLinkInput = z.infer<typeof createShareLinkSchema>
