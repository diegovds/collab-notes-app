'use client'

import { type ReactNode, Suspense, useSyncExternalStore } from 'react'

const noop = () => () => {}

/**
 * Mostra `fallback` (o skeleton da tela) no servidor e durante a hidratação,
 * e `children` só depois, no navegador. Para telas que dependem de dados da
 * sessão: o servidor nunca os tem (a sessão só existe no navegador).
 *
 * - Sem isto, uma parte que hidrata depois de outra pode encontrar o cache
 *   do TanStack Query já preenchido pela vizinha e renderizar com dados,
 *   enquanto o HTML do servidor tinha o skeleton: o React acusa erro de
 *   hidratação (intermitente, depende de quem chega primeiro).
 * - Inclui o Suspense que a tela precisa para ler a URL (`useParams`) com
 *   cacheComponents; o mesmo `fallback` serve aos dois.
 * - Em navegações dentro do app (sem hidratação), `children` aparece direto.
 */
export function ClientOnly({
  fallback,
  children,
}: {
  fallback: ReactNode
  children: ReactNode
}) {
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  )
  return (
    <Suspense fallback={fallback}>{hydrated ? children : fallback}</Suspense>
  )
}
