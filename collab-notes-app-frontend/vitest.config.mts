import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

/*
 * Testes de unidade da lógica pura (regras, formatação, schemas, datas).
 * Rodam no Node, sem navegador: componentes e hooks com React ficam para os
 * testes de ponta a ponta. Os arquivos ficam ao lado do código testado
 * (`member-rules.test.ts` junto de `member-rules.ts`).
 */
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // Datas "de calendário" dependem do fuso: fixa o do produto, para o
    // resultado não mudar conforme a máquina (ou o CI, que roda em UTC)
    env: { TZ: 'America/Sao_Paulo' },
  },
})
