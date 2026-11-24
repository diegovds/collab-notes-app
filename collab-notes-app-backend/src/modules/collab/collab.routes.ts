import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import type { RawData } from 'ws'
import { z } from 'zod'
import { authenticate } from '../../middlewares/authenticate.js'
import {
  collabParamsSchema,
  collabQuerySchema,
  ticketBodySchema,
  ticketResponseSchema,
} from './collab.schema.js'
import * as service from './collab.service.js'
import * as docManager from './doc-manager.js'
import { PageGoneError } from './shared-doc.js'

const errorSchema = z.object({ message: z.string() })

export async function collabRoutes(instance: FastifyInstance) {
  const app = instance.withTypeProvider<ZodTypeProvider>()

  app.addHook('onClose', async () => {
    await docManager.closeAll()
  })

  app.post(
    '/collab/ticket',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Collab'],
        summary: 'Gerar ticket de conexão WebSocket',
        description: 'Ticket de 60 segundos para abrir /collab/:pageId.',
        body: ticketBodySchema,
        response: { 200: ticketResponseSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const ticket = await service.issueTicket(
        app,
        request.user.sub,
        request.body.pageId,
      )
      return reply.send({ ticket, expiresIn: service.TICKET_TTL_SECONDS })
    },
  )

  app.get(
    '/collab/:pageId',
    {
      websocket: true,
      schema: {
        hide: true, // WebSocket não aparece no Swagger
        params: collabParamsSchema,
        querystring: collabQuerySchema,
      },
    },
    (socket, request) => {
      const { pageId } = request.params
      const { ticket } = request.query

      // O handler é síncrono, mas carregar o doc é assíncrono. Mensagens
      // que chegarem nesse meio-tempo ficam guardadas para não se perderem.
      const early: RawData[] = []
      const bufferEarly = (data: RawData) => early.push(data)
      socket.on('message', bufferEarly)

      const setup = async () => {
        const payload = service.verifyTicket(app, ticket, pageId)
        if (!payload) {
          socket.close(4401, 'unauthorized')
          return
        }

        const shared = await docManager.acquire(pageId, request.log)
        socket.off('message', bufferEarly)
        shared.addConnection(socket, payload.role, payload.sub)
        for (const data of early) {
          socket.emit('message', data, true)
        }
      }

      setup().catch((error) => {
        // Fora do documento: ticket ainda válido, mas a página foi apagada
        if (error instanceof PageGoneError) {
          socket.close(4404, 'page deleted')
          return
        }
        request.log.error({ err: error, pageId }, 'falha ao abrir documento')
        socket.close(1011, 'internal error')
      })
    },
  )
}
