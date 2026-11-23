import { defineConfig } from 'drizzle-kit'

// Carrega o .env sem depender do dotenv (API nativa do Node)
try {
  process.loadEnvFile()
} catch {}

export default defineConfig({
  out: './migrations',
  schema: './src/db/schema/index.ts',
  dialect: 'postgresql',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
})
