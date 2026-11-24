import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { authenticate } from '../../middlewares/authenticate.js'
import * as controller from './members.controller.js'
import {
  addMemberSchema,
  memberListResponseSchema,
  memberParamsSchema,
  memberResponseSchema,
  updateMemberSchema,
  workspaceParamsSchema,
} from './members.schema.js'

const errorSchema = z.object({ message: z.string() })

export async function membersRoutes(instance: FastifyInstance) {
  const app = instance.withTypeProvider<ZodTypeProvider>()

  app.addHook('onRequest', authenticate)

  app.get(
    '/workspaces/:workspaceId/members',
    {
      schema: {
        tags: ['Members'],
        summary: 'Listar membros do workspace',
        params: workspaceParamsSchema,
        response: { 200: memberListResponseSchema, 404: errorSchema },
      },
    },
    controller.list,
  )

  app.post(
    '/workspaces/:workspaceId/members',
    {
      schema: {
        tags: ['Members'],
        summary: 'Adicionar membro pelo email',
        description: 'O usuário precisa já ter conta. Papel padrão: viewer.',
        params: workspaceParamsSchema,
        body: addMemberSchema,
        response: {
          201: memberResponseSchema,
          403: errorSchema,
          404: errorSchema,
          409: errorSchema,
        },
      },
    },
    controller.add,
  )

  app.patch(
    '/workspaces/:workspaceId/members/:userId',
    {
      schema: {
        tags: ['Members'],
        summary: 'Alterar o papel de um membro',
        params: memberParamsSchema,
        body: updateMemberSchema,
        response: {
          200: memberResponseSchema,
          400: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    controller.updateRole,
  )

  app.delete(
    '/workspaces/:workspaceId/members/:userId',
    {
      schema: {
        tags: ['Members'],
        summary: 'Remover membro',
        params: memberParamsSchema,
        response: {
          204: z.null().describe('Membro removido'),
          400: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    controller.remove,
  )
}
