import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { authenticate } from '../../middlewares/authenticate.js'
import * as controller from './pages.controller.js'
import {
  createPageSchema,
  pageListResponseSchema,
  pageParamsSchema,
  pageResponseSchema,
  updatePageSchema,
  workspaceParamsSchema,
} from './pages.schema.js'

const errorSchema = z.object({ message: z.string() })

export async function pagesRoutes(instance: FastifyInstance) {
  const app = instance.withTypeProvider<ZodTypeProvider>()

  app.addHook('onRequest', authenticate)

  app.get(
    '/workspaces/:workspaceId/pages',
    {
      schema: {
        tags: ['Pages'],
        summary: 'Listar a árvore de páginas do workspace',
        params: workspaceParamsSchema,
        response: { 200: pageListResponseSchema, 404: errorSchema },
      },
    },
    controller.list,
  )

  app.get(
    '/workspaces/:workspaceId/pages/archived',
    {
      schema: {
        tags: ['Pages'],
        summary: 'Listar páginas arquivadas (lixeira)',
        description: 'Arquivadas mais recentes primeiro.',
        params: workspaceParamsSchema,
        response: { 200: pageListResponseSchema, 404: errorSchema },
      },
    },
    controller.listArchived,
  )

  app.post(
    '/workspaces/:workspaceId/pages',
    {
      schema: {
        tags: ['Pages'],
        summary: 'Criar página',
        params: workspaceParamsSchema,
        body: createPageSchema,
        response: {
          201: pageResponseSchema,
          400: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    controller.create,
  )

  app.get(
    '/pages/:id',
    {
      schema: {
        tags: ['Pages'],
        summary: 'Buscar página',
        params: pageParamsSchema,
        response: { 200: pageResponseSchema, 404: errorSchema },
      },
    },
    controller.getById,
  )

  app.patch(
    '/pages/:id',
    {
      schema: {
        tags: ['Pages'],
        summary: 'Renomear, mover ou trocar ícone',
        params: pageParamsSchema,
        body: updatePageSchema,
        response: {
          200: pageResponseSchema,
          400: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    controller.update,
  )

  app.delete(
    '/pages/:id',
    {
      schema: {
        tags: ['Pages'],
        summary: 'Arquivar página',
        description: 'Arquiva a página e todas as subpáginas.',
        params: pageParamsSchema,
        response: {
          204: z.null().describe('Página arquivada'),
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    controller.archive,
  )

  app.post(
    '/pages/:id/restore',
    {
      schema: {
        tags: ['Pages'],
        summary: 'Restaurar página arquivada',
        description:
          'Restaura a página e as subpáginas arquivadas junto com ela. Se o pai ainda estiver arquivado, a página volta para a raiz.',
        params: pageParamsSchema,
        response: {
          200: pageResponseSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    controller.restore,
  )
}
