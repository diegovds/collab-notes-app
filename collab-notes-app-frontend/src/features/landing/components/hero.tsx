import Link from 'next/link'
import { buttonClass } from '@/components/ui/button'
import { EditorPreview } from './editor-preview'

/** Primeira dobra: o que é, para quem, as duas ações e o editor ao vivo. */
export function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="px-5 pt-14 pb-16 sm:px-8 sm:pt-20"
    >
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-12">
        <div className="flex max-w-3xl flex-col items-center gap-5 text-center">
          <a
            href="#versoes"
            className="border-line bg-surface text-fg2 hover:bg-hover inline-flex h-8 items-center gap-2 rounded-full border px-3 font-mono text-[10.5px] tracking-[0.05em] uppercase"
          >
            <i className="bg-accent size-1.5 rounded-full" />
            Versões automáticas das últimas 24 h
          </a>
          <h1
            id="hero-title"
            className="m-0 text-[38px] leading-[1.08] font-bold tracking-[-0.03em] sm:text-[56px]"
          >
            Editor de documentos em blocos para equipes
          </h1>
          <p className="text-fg2 m-0 max-w-xl text-[17px] leading-[1.6]">
            Várias pessoas escrevem na mesma página ao mesmo tempo, e cada uma
            vê o cursor das outras, com o nome. Tudo fica salvo sozinho.
          </p>
          <div className="mt-2 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <Link
              href="/sign-up"
              className={buttonClass({ size: 'lg', className: 'px-6' })}
            >
              Criar conta
            </Link>
            <Link
              href="/sign-in"
              className={buttonClass({
                variant: 'secondary',
                size: 'lg',
                className: 'px-6',
              })}
            >
              Entrar
            </Link>
          </div>
        </div>
        <div className="bg-side border-line w-full rounded-2xl border p-2 sm:p-4">
          <EditorPreview />
        </div>
      </div>
    </section>
  )
}
