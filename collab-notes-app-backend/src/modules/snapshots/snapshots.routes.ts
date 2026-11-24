import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { authenticate } from '../../middlewares/authenticate.js'
import { pageResponseSchema } from '../pages/pages.schema.js'
import * as controller from './snapshots.controller.js'
import {
  listSnapshotsQuerySchema,
  pageParamsSchema,
  snapshotListResponseSchema,
  snapshotParamsSchema,
  snapshotWithStateResponseSchema,
} from './snapshots.schema.js'
import * as service from './snapshots.service.js'

const errorSchema = z.object({ message: z.string() })

const CLEANUP_INTERVAL_MS = 60 * 60 * 1000 // 1 hora

export async function snapshotsRoutes(instance: FastifyInstance) {
  const app = instance.withTypeProvider<ZodTypeProvider>()

  app.addHook('onRequest', authenticate)

  // Fora do documento: retenção escalonada, ao subir e de hora em hora
  // (como a limpeza dos refresh tokens; uma instância só no MVP)
  let cleanupTimer: NodeJS.Timeout | undefined
  const cleanup = async () => {
    try {
      const deleted = await service.cleanupOldSnapshots()
      if (deleted > 0) app.log.info({ deleted }, 'snapshots antigos apagados')
    } catch (error) {
      app.log.error({ err: error }, 'falha ao apagar snapshots antigos')
    }
  }
  app.addHook('onReady', async () => {
    void cleanup()
    cleanupTimer = setInterval(cleanup, CLEANUP_INTERVAL_MS)
    cleanupTimer.unref() // não segura o processo aberto
  })
  app.addHook('onClose', async () => {
    clearInterval(cleanupTimer)
  })

  app.get(
    '/pages/:id/snapshots',
    {
      schema: {
        tags: ['Snapshots'],
        summary: 'Listar versões da página',
        description:
          'Mais recentes primeiro, paginado por cursor. O conteúdo binário não é enviado. Versões antigas são rareadas: tudo das últimas 24 h, uma por hora até 7 dias, uma por dia até 30 dias e uma por semana depois.',
        params: pageParamsSchema,
        querystring: listSnapshotsQuerySchema,
        response: {
          200: snapshotListResponseSchema,
          400: errorSchema,
          404: errorSchema,
        },
      },
    },
    controller.list,
  )

  app.get(
    '/pages/:id/snapshots/:snapshotId',
    {
      schema: {
        tags: ['Snapshots'],
        summary: 'Conteúdo de uma versão (prévia)',
        description:
          'Devolve o estado do Yjs em base64, para mostrar a versão em modo leitura.',
        params: snapshotParamsSchema,
        response: { 200: snapshotWithStateResponseSchema, 404: errorSchema },
      },
    },
    controller.getById,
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
