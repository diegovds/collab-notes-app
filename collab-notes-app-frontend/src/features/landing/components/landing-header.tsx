import Link from 'next/link'
import { Brand } from '@/components/brand'

/**
 * Topo da landing (handoff 7a): a marca, Entrar e Criar conta. No celular
 * fica só o Entrar; o Criar conta vem logo abaixo, no hero (7c).
 */
export function LandingHeader() {
  return (
    <header className="mx-auto flex w-full max-w-[1120px] items-center justify-between gap-3 px-5 py-4 md:px-8 md:py-5.5">
      <Link href="/" aria-label="Collab Notes, início">
        <Brand />
      </Link>
      <nav aria-label="Conta" className="flex items-center gap-2">
        <Link
          href="/sign-in"
          className="text-fg hover:bg-hover flex h-9 items-center rounded-[7px] px-3 text-sm font-medium"
        >
          Entrar
        </Link>
        <Link
          href="/sign-up"
          className="bg-accent text-accent-fg hidden h-9 items-center rounded-[7px] px-3.5 text-sm font-semibold md:flex"
        >
          Criar conta
        </Link>
      </nav>
    </header>
  )
}
