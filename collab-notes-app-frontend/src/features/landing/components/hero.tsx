import Link from 'next/link'
import { buttonClass } from '@/components/ui/button'
import { ProductShot } from './product-shot'

/**
 * Hero da landing (handoff 7a e 7c): rótulo em mono, título de 76px (40 no
 * celular), o texto, as duas ações de 46px e a imagem do produto.
 */
export function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="mx-auto flex w-full max-w-[1120px] flex-col gap-10 px-5 pt-7 pb-12 md:gap-16 md:px-8 md:pt-18 md:pb-24"
    >
      <div className="flex max-w-[760px] flex-col gap-5">
        <span className="text-fg3 font-mono text-[11px] tracking-[.08em] uppercase">
          Editor de documentos colaborativo
        </span>
        <h1
          id="hero-title"
          className="m-0 text-[40px] leading-[1.04] font-bold tracking-[-0.035em] text-balance sm:text-[56px] lg:text-[76px]"
        >
          Páginas que a equipe escreve junto, ao mesmo tempo.
        </h1>
        <p className="text-fg2 m-0 max-w-[600px] text-[16.5px] leading-[1.55] text-pretty md:text-[19px]">
          Organize documentos em blocos numa árvore de páginas dentro de
          workspaces. Cada pessoa vê os cursores das outras enquanto edita, e as
          versões são gravadas sozinhas.
        </p>
        <div className="mt-2 flex flex-wrap gap-2.5">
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
