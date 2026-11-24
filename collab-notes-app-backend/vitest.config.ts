import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globalSetup: ['./test/global-setup.ts'],
    reporters: ['tree'], // lista cada teste, agrupado por describe
    fileParallelism: false, // um único banco para todos os arquivos
    hookTimeout: 120_000, // a primeira execução baixa a imagem do Postgres
    env: {
      NODE_ENV: 'test',
      JWT_SECRET_KEY: 'chave-de-teste-com-mais-de-32-caracteres!!',
      BASE_URL: 'http://localhost:3333',
      WEB_URL: 'http://localhost:3000',
    },
  },
})
