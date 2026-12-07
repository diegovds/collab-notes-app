import { defineConfig, devices } from '@playwright/test'
import { API_URL, WEB_PORT, WEB_URL } from './support/env'

/*
 * Testes de ponta a ponta: o front (build de produção) conversa com a API de
 * verdade, que grava num Postgres de verdade. Os dois servidores sobem
 * sozinhos (webServer), em portas e banco próprios.
 *
 * Localmente, se já houver algo rodando em 3334 e 3100, é reaproveitado
 * (mais rápido, mas o banco não é recriado). No CI, sempre do zero.
 */
const isCI = Boolean(process.env.CI)

export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : 3,
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: WEB_URL,
    locale: 'pt-BR',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // Recria o banco dos E2E, aplica as migrations e sobe a API
      command: 'node scripts/start-api.mjs',
      url: `${API_URL}/docs/json`,
      reuseExistingServer: !isCI,
      timeout: 120_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      // Build do front apontando para a API de teste, numa pasta própria
      // (.next-e2e) para não mexer no build normal
      command: `npm run build && npx next start -p ${WEB_PORT}`,
      cwd: '../collab-notes-app-frontend',
      url: `${WEB_URL}/sign-in`,
      env: {
        NEXT_PUBLIC_API_URL: API_URL,
        NEXT_DIST_DIR: '.next-e2e',
      },
      reuseExistingServer: !isCI,
      timeout: 300_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
})
