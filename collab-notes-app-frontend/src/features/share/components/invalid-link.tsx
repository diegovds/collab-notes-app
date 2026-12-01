import Link from 'next/link'
import { SystemScreen } from '@/components/layout/system-screen'
import { buttonClass } from '@/components/ui/button'

/**
 * T13, link inválido (handoff 5o e 6o): uma mensagem só, que não diz se o
 * link venceu, foi revogado ou é de uma página na lixeira (o back-end
 * também não diz), e o caminho para entrar ou criar conta.
 */
export function InvalidLink() {
  return (
    <SystemScreen
      title="Link inválido ou expirado"
      lead="Peça um link novo a quem compartilhou esta página com você."
      actions={
        <>
          <Link
            href="/sign-in"
            className={buttonClass({ variant: 'secondary', size: 'action' })}
          >
            Entrar
          </Link>
          <Link href="/sign-up" className={buttonClass({ size: 'action' })}>
            Criar conta
          </Link>
        </>
      }
    />
  )
}
