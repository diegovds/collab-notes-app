import Link from 'next/link'

/** Rodapé da landing (handoff 7a): o nome e os atalhos da conta. */
export function LandingFooter() {
  return (
    <footer className="border-line border-t">
      <div className="text-fg3 mx-auto flex w-full max-w-[1120px] items-center justify-between gap-3 p-5 text-[13px] md:px-8 md:py-6">
        <span>Collab Notes</span>
        <span className="flex gap-4">
          <Link href="/sign-in" className="text-fg2 hover:text-fg">
            Entrar
          </Link>
          <Link href="/sign-up" className="text-fg2 hover:text-fg">
            Criar conta
          </Link>
        </span>
      </div>
    </footer>
  )
}
