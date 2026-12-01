import { z } from 'zod'

/*
 * Novo link de compartilhamento (T11). O papel e a validade do Swagger
 * (Leitor por padrão; sem validade ou até uma data e hora). A mensagem da
 * data no passado é a do back-end (e do handoff, 3j).
 */

export const PAST_DATE_MESSAGE = 'A data de expiração precisa estar no futuro'

export const shareLinkSchema = z
  .object({
    role: z.enum(['viewer', 'editor']),
    expiry: z.enum(['never', 'date']),
    /** O valor do <input type="datetime-local"> ("2026-12-20T18:00") */
    expiresAt: z.string(),
  })
  .superRefine((values, ctx) => {
    if (values.expiry !== 'date') return
    if (!values.expiresAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['expiresAt'],
        message: 'Escolha a data e a hora',
      })
      return
    }
    if (new Date(values.expiresAt).getTime() <= Date.now()) {
      ctx.addIssue({
        code: 'custom',
        path: ['expiresAt'],
        message: PAST_DATE_MESSAGE,
      })
    }
  })

export type ShareLinkValues = z.infer<typeof shareLinkSchema>
