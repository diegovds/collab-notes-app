import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { authenticate } from '../../middlewares/authenticate.js'
import * as controller from './users.controller.js'
import {
  createUserSchema,
  loginSchema,
  tokenResponseSchema,
  updateUserSchema,
  userResponseSchema,
} from './users.schema.js'

const errorSchema = z.object({ message: z.string() })

export async function usersRoutes(instance: FastifyInstance) {
  const app = instance.withTypeProvider<ZodTypeProvider>()

  app.post(
    '/users',
    {
      schema: {
        tags: ['Users'],
        security: [],
        summary: 'Criar um novo usuário',
        body: createUserSchema,
        response: { 201: userResponseSchema, 409: errorSchema },
      },
    },
    controller.createUser,
  )

  app.post(
    '/users/login',
    {
      schema: {
        tags: ['Users'],
        security: [],
        summary: 'Autenticar usuário',
        description: 'Retorna um token JWT para os endpoints protegidos.',
        body: loginSchema,
        response: { 200: tokenResponseSchema, 401: errorSchema },
      },
    },
    controller.login,
  )

  app.get(
    '/users',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Users'],
        summary: 'Buscar perfil do usuário',
        response: { 200: userResponseSchema, 404: errorSchema },
      },
    },
    controller.getUserById,
  )

  app.patch(
    '/users',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Users'],
        summary: 'Atualizar usuário',
        body: updateUserSchema,
        response: {
          200: userResponseSchema,
          401: errorSchema,
          404: errorSchema,
          409: errorSchema,
        },
      },
    },
    controller.updateUser,
  )

  app.delete(
    '/users',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Users'],
        summary: 'Deletar usuário',
        description:
          'Remove o usuário autenticado e os workspaces dos quais é dono.',
        response: {
          204: z.null().describe('Usuário deletado com sucesso'),
          404: errorSchema,
        },
      },
    },
    controller.deleteUser,
  )
}
