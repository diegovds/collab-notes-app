import Link from 'next/link'
import { buttonClass } from '@/components/ui/button'

/** Chamada final (handoff 7a): o primeiro workspace e o Criar conta. */
export function CtaSection() {
  return (
    <section
      aria-labelledby="cta-title"
      className="mx-auto flex w-full max-w-[1120px] flex-col items-stretch justify-between gap-6 px-5 py-14 md:flex-row md:items-center md:px-8 md:py-24"
    >
      <div className="flex flex-col gap-2">
        <h2
          id="cta-title"
          className="m-0 text-[30px] leading-[1.1] font-semibold tracking-[-0.025em] text-balance md:text-[40px]"
        >
          Crie seu primeiro workspace
        </h2>
        <p className="text-fg2 m-0 text-[15px] leading-[1.55]">
          Você vira owner e chama as pessoas pelo email que elas usam para
          entrar.
        </p>
      </div>
      <Link
        href="/sign-up"
        className={buttonClass({ size: 'xl', className: 'shrink-0' })}
      >
        Criar conta
      </Link>
    </section>
  )
}
