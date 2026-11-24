import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { authenticate } from '../../middlewares/authenticate.js'
import * as hub from './events.hub.js'
import {
  eventsQuerySchema,
  eventsTicketResponseSchema,
  workspaceParamsSchema,
} from './events.schema.js'
import * as service from './events.service.js'

const errorSchema = z.object({ message: z.string() })

export async function eventsRoutes(instance: FastifyInstance) {
  const app = instance.withTypeProvider<ZodTypeProvider>()

  app.addHook('onClose', async () => {
    hub.closeAll()
  })

  app.post(
    '/workspaces/:workspaceId/events/ticket',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Events'],
        summary: 'Gerar ticket do canal de eventos do workspace',
        description:
          'Ticket de 60 segundos para abrir /workspaces/:workspaceId/events (WebSocket). Os eventos são JSON: page.created, page.updated, pages.archived, pages.restored, member.added, member.updated, member.removed e workspace.updated, todos com actorId.',
        params: workspaceParamsSchema,
        response: { 200: eventsTicketResponseSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const ticket = await service.issueTicket(
        app,
        request.user.sub,
        request.params.workspaceId,
      )
      return reply.send({ ticket, expiresIn: service.TICKET_TTL_SECONDS })
    },
  )

  app.get(
    '/workspaces/:workspaceId/events',
    {
      websocket: true,
      schema: {
        hide: true, // WebSocket não aparece no Swagger
        params: workspaceParamsSchema,
        querystring: eventsQuerySchema,
      },
    },
    (socket, request) => {
      const { workspaceId } = request.params

      const setup = async () => {
        const payload = service.verifyTicket(
          app,
          request.query.ticket,
          workspaceId,
        )
        if (!payload) {
          socket.close(4401, 'unauthorized')
          return
        }

        // Confere de novo: o ticket vale 60 s e a pessoa pode ter saído
        const access = await service.currentAccess(payload.sub, workspaceId)
        if (access !== 'ok') {
          socket.close(
            access === 'deleted' ? 4404 : 4403,
            access === 'deleted' ? 'workspace deleted' : 'forbidden',
          )
          return
        }

        hub.subscribe(workspaceId, socket, payload.sub)
      }

      setup().catch((error) => {
        request.log.error({ err: error, workspaceId }, 'falha ao abrir eventos')
        socket.close(1011, 'internal error')
      })
    },
  )
}
