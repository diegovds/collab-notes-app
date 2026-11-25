import Link from 'next/link'
import { Brand } from '@/components/brand'
import { buttonClass } from '@/components/ui/button'

/** Fechamento: a ação principal mais uma vez, e o rodapé. */
export function LandingFooter() {
  return (
    <footer className="border-line border-t px-5 pt-20 pb-10 sm:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-16">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div className="flex flex-col gap-3">
            <h2 className="m-0 text-[30px] leading-[1.15] font-bold tracking-[-0.02em] sm:text-[40px]">
              Escreva com a equipe hoje
            </h2>
            <p className="text-fg2 m-0 text-base">
              Crie a conta; o primeiro workspace vem logo em seguida.
            </p>
          </div>
          <Link
            href="/sign-up"
            className={buttonClass({ size: 'lg', className: 'px-6' })}
          >
            Criar conta
          </Link>
        </div>
        <div className="border-line text-fg3 flex flex-col gap-4 border-t pt-6 text-[13px] sm:flex-row sm:items-center sm:justify-between">
          <Brand />
          <span>© 2026 Collab Notes</span>
        </div>
      </div>
    </footer>
  )
}
