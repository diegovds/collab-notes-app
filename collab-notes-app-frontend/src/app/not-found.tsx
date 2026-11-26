import type { Metadata } from 'next'
import Link from 'next/link'
import { SystemScreen } from '@/components/layout/system-screen'
import { buttonClass } from '@/components/ui/button'

export const metadata: Metadata = {
  title: 'Não encontrado · Collab Notes',
}

/**
 * T17, Não encontrado (handoff 5p): endereço que não existe, ou página e
 * workspace a que a pessoa não tem acesso. O back-end não distingue os dois
 * casos, então a mensagem também não. Também é o que o `notFound()` mostra.
 *
 * "Início" é a landing: quem tem sessão sai dela direto para o último
 * workspace usado (ou para a boas-vindas), pelo GuestOnly.
 */
export default function NotFound() {
  return (
    <SystemScreen
      title="Não encontramos isto"
      lead="O endereço pode estar errado, ou o conteúdo não está disponível para a sua conta."
      actions={
        <Link href="/" className={buttonClass({ size: 'action' })}>
          Voltar ao início
        </Link>
      }
    />
  )
}
