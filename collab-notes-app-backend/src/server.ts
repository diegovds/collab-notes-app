import { buildApp } from './app.js'
import { env } from './config/env.js'

const app = buildApp()

await app.listen({ host: env.HOST, port: env.PORT })

// Ao desligar, o onClose do módulo collab salva os documentos abertos
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    await app.close()
    process.exit(0)
  })
}
