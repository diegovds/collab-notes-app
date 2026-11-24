import { z } from 'zod'

export const pageParamsSchema = z.object({ id: z.uuid() })

export const snapshotParamsSchema = z.object({
  id: z.uuid(),
  snapshotId: z.uuid(),
})

// O estado binário (bytea) não vai na listagem: pode ser grande e o front
// só precisa saber quais versões existem
export const snapshotResponseSchema = z.object({
  id: z.uuid(),
  pageId: z.uuid(),
  size: z.number().describe('Tamanho do estado em bytes'),
  createdAt: z.date(),
})

export const snapshotListResponseSchema = z.array(snapshotResponseSchema)
