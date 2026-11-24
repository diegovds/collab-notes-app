import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { authenticate } from '../../middlewares/authenticate.js'
import * as controller from './share-links.controller.js'
import {
  createdShareLinkResponseSchema,
  createShareLinkSchema,
  pageParamsSchema,
  shareLinkListResponseSchema,
  shareLinkParamsSchema,
  shareTicketResponseSchema,
  shareTokenParamsSchema,
} from './share-links.schema.js'

const errorSchema = z.object({ message: z.string() })

export async function shareLinksRoutes(instance: FastifyInstance) {
  const app = instance.withTypeProvider<ZodTypeProvider>()

  app.post(
    '/pages/:id/share-links',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Share links'],
        summary: 'Criar link de compartilhamento',
        description:
          'O token vem só nesta resposta. O banco guarda apenas o hash.',
        params: pageParamsSchema,
        body: createShareLinkSchema,
        response: {
          201: createdShareLinkResponseSchema,
          400: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    controller.create,
  )

  app.get(
    '/pages/:id/share-links',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Share links'],
        summary: 'Listar links da página',
        description: 'Sem os tokens, que não ficam salvos.',
        params: pageParamsSchema,
        response: {
          200: shareLinkListResponseSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    controller.list,
  )

  app.delete(
    '/share-links/:id',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Share links'],
        summary: 'Revogar link',
        description: 'Quem está conectado pelo link é desconectado.',
        params: shareLinkParamsSchema,
        response: {
          204: z.null().describe('Link revogado'),
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    controller.remove,
  )

  app.post(
    '/share/:token/ticket',
    {
      schema: {
        tags: ['Share links'],
        security: [],
        summary: 'Trocar o token do link por um ticket do collab',
        description: 'Pública. Use o ticket em /collab/:pageId.',
        params: shareTokenParamsSchema,
        response: { 200: shareTicketResponseSchema, 404: errorSchema },
      },
    },
    controller.issueTicket,
  )
}
