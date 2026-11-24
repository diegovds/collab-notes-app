import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { authenticate } from '../../middlewares/authenticate.js'
import * as controller from './workspaces.controller.js'
import {
  createWorkspaceSchema,
  updateWorkspaceSchema,
  workspaceListResponseSchema,
  workspaceParamsSchema,
  workspaceResponseSchema,
} from './workspaces.schema.js'

const errorSchema = z.object({ message: z.string() })

export async function workspacesRoutes(instance: FastifyInstance) {
  const app = instance.withTypeProvider<ZodTypeProvider>()

  app.addHook('onRequest', authenticate)

  app.get(
    '/workspaces',
    {
      schema: {
        tags: ['Workspaces'],
        summary: 'Listar os workspaces dos quais o usuário é membro',
        response: { 200: workspaceListResponseSchema },
      },
    },
    controller.list,
  )

  app.post(
    '/workspaces',
    {
      schema: {
        tags: ['Workspaces'],
        summary: 'Criar workspace',
        description: 'O criador entra como owner.',
        body: createWorkspaceSchema,
        response: { 201: workspaceResponseSchema },
      },
    },
    controller.create,
  )

  app.patch(
    '/workspaces/:id',
    {
      schema: {
        tags: ['Workspaces'],
        summary: 'Renomear workspace',
        params: workspaceParamsSchema,
        body: updateWorkspaceSchema,
        response: {
          200: workspaceResponseSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    controller.update,
  )

  app.delete(
    '/workspaces/:id',
    {
      schema: {
        tags: ['Workspaces'],
        summary: 'Excluir workspace',
        description: 'Remove o workspace com todas as páginas e membros.',
        params: workspaceParamsSchema,
        response: {
          204: z.null().describe('Workspace excluído'),
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    controller.remove,
  )
}
