import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { authenticate } from '../../middlewares/authenticate.js'
import { pageResponseSchema } from '../pages/pages.schema.js'
import * as controller from './snapshots.controller.js'
import {
  pageParamsSchema,
  snapshotListResponseSchema,
  snapshotParamsSchema,
} from './snapshots.schema.js'

const errorSchema = z.object({ message: z.string() })

export async function snapshotsRoutes(instance: FastifyInstance) {
  const app = instance.withTypeProvider<ZodTypeProvider>()

  app.addHook('onRequest', authenticate)

  app.get(
    '/pages/:id/snapshots',
    {
      schema: {
        tags: ['Snapshots'],
        summary: 'Listar versões da página',
        description:
          'Mais recentes primeiro. O conteúdo binário não é enviado.',
        params: pageParamsSchema,
        response: { 200: snapshotListResponseSchema, 404: errorSchema },
      },
    },
    controller.list,
  )

  app.post(
    '/pages/:id/snapshots/:snapshotId/restore',
    {
      schema: {
        tags: ['Snapshots'],
        summary: 'Restaurar versão como página nova',
        description:
          'Cria uma página nova com o conteúdo do snapshot, ao lado da original. A original não muda.',
        params: snapshotParamsSchema,
        response: {
          201: pageResponseSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    controller.restore,
  )
}
