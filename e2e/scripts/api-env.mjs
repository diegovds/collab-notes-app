/*
 * Ambiente da API de teste: usado para subi-la (start-api.mjs) e pelos
 * scripts que rodam com o código do back-end apontando para o banco dos E2E.
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const POSTGRES_URL =
  process.env.E2E_POSTGRES_URL ?? 'postgresql://docker:docker@localhost:5432'
export const DATABASE = 'collab-notes-e2e'

export const backendDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../collab-notes-app-backend',
)

export const apiEnv = {
  ...process.env,
  NODE_ENV: 'test', // sem logs e cookies sem Secure (http://localhost)
  PORT: '3334',
  DATABASE_URL: `${POSTGRES_URL}/${DATABASE}`,
  JWT_SECRET_KEY: 'chave-dos-testes-e2e-com-mais-de-32-caracteres',
  BASE_URL: 'http://localhost:3334',
  WEB_URL: 'http://localhost:3100',
}
