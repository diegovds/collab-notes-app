import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import type { RawData } from 'ws'
import { z } from 'zod'
import { authenticate } from '../../middlewares/authenticate.js'
import * as shareLinks from '../share-links/share-links.service.js'
import { findPageStatus } from './collab.persistence.js'
import {
  collabParamsSchema,
  collabQuerySchema,
  ticketBodySchema,
  ticketResponseSchema,
} from './collab.schema.js'
import type { CollabRole } from './collab.service.js'
import * as service from './collab.service.js'
import * as docManager from './doc-manager.js'
import { PageGoneError, SHARE_SUBJECT_PREFIX } from './shared-doc.js'

const errorSchema = z.object({ message: z.string() })

type Access = { role: CollabRole; expiresAt: Date | null }

// Membro: papel no workspace, sem validade. Link: papel e validade do link,
// se ainda estiver ativo.
async function currentAccess(
  sub: string,
  pageId: string,
): Promise<Access | null> {
  if (!sub.startsWith(SHARE_SUBJECT_PREFIX)) {
    const role = await service.currentMemberRole(sub, pageId)
    return role ? { role, expiresAt: null } : null
  }
  const linkId = sub.slice(SHARE_SUBJECT_PREFIX.length)
  if (!z.uuid().safeParse(linkId).success) return null
  return shareLinks.currentAccess(linkId, pageId)
}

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

        // Fora do documento: página apagada (4404) vem antes de sem acesso
        if (!(await findPageStatus(pageId))) {
          socket.close(4404, 'page deleted')
          return
        }

        // Fora do documento: confere o acesso de novo, com o papel atual
        const access = await currentAccess(payload.sub, pageId)
        if (!access) {
          socket.close(4403, 'forbidden')
          return
        }

        const shared = await docManager.acquire(pageId, request.log)
        socket.off('message', bufferEarly)
        shared.addConnection(socket, access.role, payload.sub, access.expiresAt)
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
