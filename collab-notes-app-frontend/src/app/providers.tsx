'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import type { ReactNode } from 'react'
import { ApiError, setOnSessionLost } from '@/api/http'
import { signInPath } from '@/lib/routes'

const isClientError = (error: unknown) =>
  error instanceof ApiError && error.status < 500

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Os eventos do workspace (WebSocket) mantêm o cache atualizado;
        // não precisa buscar de novo a cada montagem
        staleTime: 30_000,
        // Erro 4xx (403, 404…) não melhora tentando de novo
        retry: (failureCount, error) =>
          !isClientError(error) && failureCount < 2,
        // Falha do servidor ou sem conexão, mesmo depois das retentativas:
        // a tela não tem o que mostrar, então vai para "Algo deu errado"
        // (app/error.tsx, T17). Os 4xx ficam com cada tela (ex.: 404 vira
        // "Não encontrado"; 401 já leva ao login pelo mutator)
        throwOnError: (error) => !isClientError(error),
      },
    },
  })
}

let browserQueryClient: QueryClient | undefined

// Uma rota exige sessão e não há: vai ao login. Se havia uma sessão que não
// pôde ser renovada, com o aviso (T17 → T2, tela 5g). Recarrega a página de
// propósito, para não sobrar nenhum dado da sessão anterior em memória.
setOnSessionLost((reason) => {
  browserQueryClient?.clear()
  window.location.assign(signInPath(reason === 'missing' ? undefined : reason))
})

// Como na documentação do Next 16: um cliente novo por renderização no
// servidor e um só no navegador, para o cache sobreviver entre renders
function getQueryClient() {
  if (typeof window === 'undefined') return makeQueryClient()
  browserQueryClient ??= makeQueryClient()
  return browserQueryClient
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={getQueryClient()}>
      {children}
      {process.env.NODE_ENV === 'development' && <ReactQueryDevtools />}
    </QueryClientProvider>
  )
}
