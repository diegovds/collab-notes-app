import { z } from 'zod'

export const pageParamsSchema = z.object({ id: z.uuid() })

export const snapshotParamsSchema = z.object({
  id: z.uuid(),
  snapshotId: z.uuid(),
})

export const listSnapshotsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().optional().describe('nextCursor da página anterior'),
})

// O estado binário (bytea) não vai na listagem: pode ser grande e o front
// só precisa saber quais versões existem
export const snapshotResponseSchema = z.object({
  id: z.uuid(),
  pageId: z.uuid(),
  size: z.number().describe('Tamanho do estado em bytes'),
  characters: z
    .number()
    .int()
    .nullable()
    .describe(
      'Caracteres do texto da versão; null em versões gravadas antes de o servidor contar',
    ),
  createdAt: z.date(),
})

export const snapshotListResponseSchema = z.object({
  items: z.array(snapshotResponseSchema),
  nextCursor: z.string().nullable().describe('null quando não há mais versões'),
})

export const snapshotWithStateResponseSchema = snapshotResponseSchema.extend({
  state: z
    .string()
    .describe('Estado do Yjs em base64: Y.applyUpdate(doc, bytes)'),
})

export type ListSnapshotsQuery = z.infer<typeof listSnapshotsQuerySchema>
