import type { ReactNode } from 'react'

type MockWindowProps = {
  /** Barra do topo: breadcrumbs, presença, ações */
  bar: ReactNode
  children: ReactNode
  /** Descrição do que a ilustração mostra, para leitores de tela */
  label: string
  className?: string
}

/**
 * Janela ilustrativa do app nas seções da landing. É só imagem: o conteúdo
 * fica escondido de leitores de tela, que leem `label`.
 */
export function MockWindow({
  bar,
  children,
  label,
  className = '',
}: MockWindowProps) {
  return (
    <div
      role="img"
      aria-label={label}
      className={`border-line bg-surface overflow-hidden rounded-xl border text-left shadow-[0_24px_60px_-28px_oklch(0.22_0.012_195/0.35)] ${className}`}
    >
      <div aria-hidden="true" className="flex h-full flex-col">
        <div className="border-line text-fg2 flex h-11 shrink-0 items-center gap-3 border-b px-4 text-[13px]">
          <span className="flex gap-1.5">
            <i className="bg-line size-2.5 rounded-full" />
            <i className="bg-line size-2.5 rounded-full" />
            <i className="bg-line size-2.5 rounded-full" />
          </span>
          {bar}
        </div>
        <div className="min-h-0 flex-1">{children}</div>
      </div>
    </div>
  )
}
