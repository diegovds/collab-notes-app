'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import type { ReactNode } from 'react'
import { ApiError, setOnSessionLost } from '@/api/http'

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Os eventos do workspace (WebSocket) mantêm o cache atualizado;
        // não precisa buscar de novo a cada montagem
        staleTime: 30_000,
        // Erro 4xx (403, 404…) não melhora tentando de novo
        retry: (failureCount, error) =>
          !(error instanceof ApiError && error.status < 500) &&
          failureCount < 2,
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
  window.location.assign(
    reason === 'expired' ? '/sign-in?reason=expired' : '/sign-in',
  )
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
