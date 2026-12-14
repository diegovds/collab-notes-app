import Link from 'next/link'
import { PresenceCursor, PresenceSelection } from '@/components/presence'
import { buttonClass } from '@/components/ui/button'
import { ProductShot } from './product-shot'

// A mesma pessoa e cor do editor na imagem logo abaixo (Marina, --p2)
const MARINA = { name: 'Marina', hue: 60 }

/**
 * Hero da landing: o título já mostra o produto (Marina selecionando "ao
 * mesmo tempo", com o cursor dela), o texto, as duas ações e a imagem do
 * editor, que entra na primeira tela com os cursores à vista.
 */
export function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="mx-auto flex w-full max-w-280 flex-col gap-10 px-5 pt-10 pb-12 md:gap-14 md:px-8 md:pt-14 md:pb-24"
    >
      <div className="flex flex-col gap-5">
        <h1
          id="hero-title"
          className="m-0 max-w-240 pt-4 text-[40px] leading-[1.08] font-semibold tracking-[-0.03em] text-balance sm:text-[52px] lg:text-[64px]"
        >
          Páginas que a equipe escreve{' '}
          <PresenceSelection hue={MARINA.hue}>ao mesmo tempo</PresenceSelection>
          <span aria-hidden="true">
            <PresenceCursor {...MARINA} large />
          </span>
        </h1>
        <p className="text-fg2 m-0 max-w-150 text-[16px] leading-[1.6] text-pretty md:text-[18px]">
          Cada pessoa vê o cursor das outras enquanto edita, e as versões se
          gravam sozinhas. As páginas ficam numa árvore, separadas por
          workspace.
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <Link href="/sign-up" className={buttonClass({ size: 'xl' })}>
            Criar conta
          </Link>
          <Link
            href="/sign-in"
            className={buttonClass({ variant: 'secondary', size: 'xl' })}
          >
            Já tenho conta
          </Link>
        </div>
      </div>
      <ProductShot />
    </section>
  )
}
