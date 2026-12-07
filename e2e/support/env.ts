/*
 * Endereços dos servidores de teste. Portas próprias, para não disputar com
 * os de desenvolvimento (front 3000, API 3333), e um banco só dos E2E.
 */
export const API_PORT = 3334
export const WEB_PORT = 3100
export const API_URL = `http://localhost:${API_PORT}`
export const WEB_URL = `http://localhost:${WEB_PORT}`

/** Servidor Postgres (sem o nome do banco): o do docker compose do back-end */
export const POSTGRES_URL =
  process.env.E2E_POSTGRES_URL ?? 'postgresql://docker:docker@localhost:5432'
export const E2E_DATABASE = 'collab-notes-e2e'
export const E2E_DATABASE_URL = `${POSTGRES_URL}/${E2E_DATABASE}`

/** Senha de todas as contas criadas pelos testes */
export const PASSWORD = 'senha-certa-123'
