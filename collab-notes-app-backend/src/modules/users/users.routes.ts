import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { authenticate } from '../../middlewares/authenticate.js'
import * as controller from './users.controller.js'
import {
  createUserSchema,
  deleteUserSchema,
  deletionCheckResponseSchema,
  loginSchema,
  sessionResponseSchema,
  updateUserSchema,
  userResponseSchema,
} from './users.schema.js'
import * as service from './users.service.js'

const errorSchema = z.object({ message: z.string() })

// O refresh pode dizer por que a sessão acabou
const refreshErrorSchema = errorSchema.extend({
  reason: z
    .enum(['password_changed'])
    .optional()
    .describe(
      'password_changed: a senha foi trocada (em qualquer dispositivo)',
    ),
})

const CLEANUP_INTERVAL_MS = 60 * 60 * 1000 // 1 hora

export async function usersRoutes(instance: FastifyInstance) {
  const app = instance.withTypeProvider<ZodTypeProvider>()

  // Apaga refresh tokens expirados ao subir e depois de hora em hora.
  // Basta rodar no processo porque o MVP tem uma instância só.
  let cleanupTimer: NodeJS.Timeout | undefined
  const cleanup = async () => {
    try {
      const deleted = await service.cleanupExpiredRefreshTokens()
      if (deleted > 0)
        app.log.info({ deleted }, 'refresh tokens expirados apagados')
    } catch (error) {
      app.log.error({ err: error }, 'falha ao apagar refresh tokens expirados')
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
        description:
          'Grava dois cookies httpOnly: cn_access (token de acesso, 15 minutos) e cn_refresh (refresh token, 30 dias, só em /users). O corpo traz só quando o acesso vence.',
        body: loginSchema,
        response: { 200: sessionResponseSchema, 401: errorSchema },
      },
    },
    controller.login,
  )

  app.post(
    '/users/refresh',
    {
      schema: {
        tags: ['Users'],
        security: [],
        summary: 'Renovar o token de acesso',
        description:
          'Lê o refresh token do cookie cn_refresh e grava um par novo nos cookies. O refresh token usado deixa de valer; reutilizá-lo derruba todas as sessões do usuário. Falhando, apaga os cookies.',
        response: { 200: sessionResponseSchema, 401: refreshErrorSchema },
      },
    },
    controller.refresh,
  )

  app.post(
    '/users/logout',
    {
      schema: {
        tags: ['Users'],
        security: [],
        summary: 'Encerrar a sessão',
        description:
          'Revoga o refresh token do cookie cn_refresh e apaga os dois cookies. Um token de acesso copiado antes continuaria válido até expirar (no máximo 15 minutos).',
        response: { 204: z.null().describe('Sessão encerrada') },
      },
    },
    controller.logout,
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

  app.get(
    '/users/deletion-check',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Users'],
        summary: 'O que acontece com os workspaces ao excluir a conta',
        description:
          'Workspaces onde a pessoa é a única owner e há outros membros (precisam de um novo owner) e os que serão excluídos junto, por ela ser a única integrante.',
        response: { 200: deletionCheckResponseSchema },
      },
    },
    controller.deletionCheck,
  )

  app.delete(
    '/users',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Users'],
        summary: 'Deletar usuário',
        description:
          'Remove o usuário autenticado. Onde ele é o único owner e há outros membros, `transfers` precisa indicar quem assume (veja /users/deletion-check); senão responde 409. Workspaces em que ele é o único integrante são excluídos junto.',
        body: deleteUserSchema,
        response: {
          204: z.null().describe('Usuário deletado com sucesso'),
          400: errorSchema,
          404: errorSchema,
          409: errorSchema,
        },
      },
    },
    controller.deleteUser,
  )
}
