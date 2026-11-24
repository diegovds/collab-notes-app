import { defineConfig } from 'orval'

// Swagger do back-end (precisa estar rodando: npm run dev na pasta do back)
const input = process.env.ORVAL_INPUT ?? 'http://localhost:3333/docs/json'

export default defineConfig({
  // Hooks do TanStack Query + funções de acesso, um arquivo por tag do Swagger
  api: {
    input: { target: input },
    output: {
      mode: 'tags-split',
      target: 'src/api/generated/endpoints',
      schemas: 'src/api/generated/model',
      client: 'react-query',
      httpClient: 'fetch',
      clean: true,
      override: {
        // Todas as chamadas passam pelo mutator (auth, refresh, erros)
        mutator: { path: 'src/api/http.ts', name: 'http' },
        fetch: { includeHttpResponseReturnType: false },
        // Sem o AbortSignal do TanStack Query no fetch: no modo estrito do
        // React (dev), a montagem dupla cancelava as requisições e o
        // DevTools mostrava erros. Sem o sinal, a remontagem reaproveita a
        // requisição em andamento. Custo: sair da tela no meio de uma busca
        // não a aborta (a resposta chega e vai para o cache).
        query: { signal: false },
      },
    },
  },
  // Schemas Zod dos corpos e respostas, para os formulários (zodResolver)
  zod: {
    input: { target: input },
    output: {
      mode: 'tags-split',
      target: 'src/api/generated/zod',
      client: 'zod',
      fileExtension: '.zod.ts',
      clean: true,
    },
  },
})
