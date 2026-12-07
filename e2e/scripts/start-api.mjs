#!/usr/bin/env node
/**
 * Sobe a API para os testes E2E: recria o banco `collab-notes-e2e` do zero,
 * aplica as migrations do back-end e inicia o servidor na porta 3334.
 * Chamado pelo `webServer` do playwright.config.ts; não precisa rodar à mão.
 */

import { spawn, spawnSync } from 'node:child_process'
import pg from 'pg'
import { apiEnv, backendDir, DATABASE, POSTGRES_URL } from './api-env.mjs'

// 1. Banco do zero: nenhum dado de uma rodada vaza para a próxima
const admin = new pg.Client({ connectionString: `${POSTGRES_URL}/postgres` })
await admin.connect()
await admin.query(`DROP DATABASE IF EXISTS "${DATABASE}" WITH (FORCE)`)
await admin.query(`CREATE DATABASE "${DATABASE}"`)
await admin.end()

// 2. Migrations do back-end (as mesmas do deploy)
const migrate = spawnSync('npx', ['tsx', 'src/scripts/migrate.ts'], {
  cwd: backendDir,
  env: apiEnv,
  stdio: 'inherit',
  shell: true,
})
if (migrate.status !== 0) process.exit(migrate.status ?? 1)

// 3. A API; o Playwright encerra este processo (e ela junto) no fim
const server = spawn('npx', ['tsx', 'src/server.ts'], {
  cwd: backendDir,
  env: apiEnv,
  stdio: 'inherit',
  shell: true,
})
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.kill(signal))
}
server.on('exit', (code) => process.exit(code ?? 0))
