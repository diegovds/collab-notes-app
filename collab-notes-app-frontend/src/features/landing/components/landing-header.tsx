import Link from 'next/link'
import { Brand } from '@/components/brand'
import { buttonClass } from '@/components/ui/button'

const SECTIONS = [
  { href: '#paginas', label: 'Páginas' },
  { href: '#acesso', label: 'Acesso' },
  { href: '#versoes', label: 'Versões' },
  { href: '#perguntas', label: 'Perguntas' },
]

/** Barra fixa da landing: marca, âncoras das seções (desktop) e conta. */
export function LandingHeader() {
  return (
    <header className="border-line bg-bg/90 sticky top-0 z-10 border-b backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/" aria-label="Collab Notes, início">
          <Brand />
        </Link>
        <nav aria-label="Seções" className="hidden md:block">
          <ul className="m-0 flex list-none gap-1 p-0">
            {SECTIONS.map((section) => (
              <li key={section.href}>
                <a
                  href={section.href}
                  className={buttonClass({ variant: 'ghost', size: 'sm' })}
                >
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2">
          <Link
            href="/sign-in"
            className={buttonClass({ variant: 'ghost', size: 'sm' })}
          >
            Entrar
          </Link>
          <Link href="/sign-up" className={buttonClass({ size: 'sm' })}>
            Criar conta
          </Link>
        </div>
      </div>
    </header>
  )
}
