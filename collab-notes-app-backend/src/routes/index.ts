import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { env } from '../config/env.js'

// Descomente cada módulo à medida que ele for criado
// import { collabRoutes } from '../modules/collab/collab.routes.js'
// import { pagesRoutes } from '../modules/pages/pages.routes.js'
// import { usersRoutes } from '../modules/users/users.routes.js'
// import { workspacesRoutes } from '../modules/workspaces/workspaces.routes.js'
// import { membersRoutes } from '../modules/members/members.routes.js'
// import { snapshotsRoutes } from '../modules/snapshots/snapshots.routes.js'
// import { shareLinksRoutes } from '../modules/share-links/share-links.routes.js'

export async function routes(app: FastifyInstance) {
  app.get(
    '/',
    {
      schema: {
        tags: ['Default'],
        security: [],
        summary: 'Página inicial da API',
        response: { 200: z.object({ api: z.string() }) },
      },
    },
    async (_request, reply) => {
      reply.send({
        api: `Acesse ${env.BASE_URL}/docs para ver a documentação.`,
      })
    },
  )

  // app.register(usersRoutes)
  // app.register(pagesRoutes)
  // app.register(collabRoutes)
  // app.register(workspacesRoutes)
  // app.register(membersRoutes)
  // app.register(snapshotsRoutes)
  // app.register(shareLinksRoutes)
}
