'use client'

import { useQueryErrorResetBoundary } from '@tanstack/react-query'
import { SystemScreen } from '@/components/layout/system-screen'
import { Button } from '@/components/ui/button'

type ErrorProps = {
  error: unknown
  retry: () => void
}

/**
 * T17, Erro inesperado (handoff 5q): falha do servidor (5xx) ou sem conexão
 * ao carregar os dados de uma tela (providers.tsx manda esses erros para cá),
 * ou um erro de renderização. "Tentar de novo" limpa o erro das buscas e
 * renderiza a tela outra vez, buscando de novo.
 */
export default function ErrorScreen({ retry }: ErrorProps) {
  const queries = useQueryErrorResetBoundary()

  return (
    <>
      <title>Algo deu errado · Collab Notes</title>
      <SystemScreen
        title="Algo deu errado"
        lead="Erro interno do servidor. Tente de novo em instantes."
        actions={
          <Button
            size="action"
            onClick={() => {
              queries.reset()
              retry()
            }}
          >
            Tentar de novo
          </Button>
        }
      />
    </>
  )
}
