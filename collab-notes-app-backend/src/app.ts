import fastifyCookie from '@fastify/cookie'
import fastifyCors from '@fastify/cors'
import fastifyJwt from '@fastify/jwt'
import fastifySwagger from '@fastify/swagger'
import fastifySwaggerUi from '@fastify/swagger-ui'
import fastifyWebsocket from '@fastify/websocket'
import fastify, { type FastifyError } from 'fastify'
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod'
import { env } from './config/env.js'
import { AppError } from './lib/app-error.js'
import { ACCESS_COOKIE } from './lib/auth-cookies.js'
import { routes } from './routes/index.js'

// pino-pretty é devDependency: só em desenvolvimento. Produção mantém JSON.
const loggerByEnv = {
  development: {
    transport: {
      target: 'pino-pretty',
      options: { translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
    },
  },
  production: true,
  test: false,
}

export function buildApp() {
  const app = fastify({
    logger: loggerByEnv[env.NODE_ENV],
  }).withTypeProvider<ZodTypeProvider>()

  app.setSerializerCompiler(serializerCompiler)
  app.setValidatorCompiler(validatorCompiler)

  app.register(fastifyCors, {
    origin: env.WEB_URL,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    // Fora do documento: o front envia os cookies de sessão (credentials)
    credentials: true,
  })

  // Fora do documento: o token de acesso vem do cookie cn_access; o header
  // Authorization continua aceito (testes, Swagger, clientes fora do navegador)
  app.register(fastifyCookie)
  app.register(fastifyJwt, {
    secret: env.JWT_SECRET_KEY,
    cookie: { cookieName: ACCESS_COOKIE, signed: false },
  })

  // Limita o tamanho de cada mensagem WebSocket (1 MB)
  app.register(fastifyWebsocket, {
    options: { maxPayload: 1024 * 1024 },
  })

  app.register(fastifySwagger, {
    openapi: {
      info: {
        title: 'Collab Notes API',
        version: '0.0.1',
        description: 'API do editor colaborativo em blocos',
      },
      components: {
        securitySchemes: {
          bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        },
      },
      security: [{ bearerAuth: [] }],
    },
    transform: jsonSchemaTransform,
  })

  app.register(fastifySwaggerUi, { routePrefix: '/docs' })

  app.setErrorHandler<FastifyError>((error, request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      return reply
        .status(400)
        .send({ message: 'Dados inválidos', issues: error.validation })
    }

    if (error instanceof AppError) {
      const { message, reason } = error
      return reply
        .status(error.statusCode)
        .send(reason ? { message, reason } : { message })
    }

    if (error.statusCode && error.statusCode < 500) {
      return reply.status(error.statusCode).send({ message: error.message })
    }

    request.log.error(error)
    return reply.status(500).send({ message: 'Erro interno do servidor' })
  })

  app.register(routes)

  return app
}
