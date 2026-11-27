type PageIconProps = {
  /** Emoji escolhido pela pessoa; sem ele, o ícone padrão (documento) */
  icon: string | null
  /** sm: árvore (14px); md: Lixeira (20px); lg: cartões do Início (28px) */
  size?: 'sm' | 'md' | 'lg'
}

const EMOJI = {
  sm: 'w-4 shrink-0 text-center text-sm leading-none',
  md: 'text-xl leading-7',
  lg: 'text-[26px] leading-7',
} as const

const SVG = { sm: 14, md: 20, lg: 28 } as const

/** Ícone de uma página: o emoji dela ou um retângulo contornado. */
export function PageIcon({ icon, size = 'sm' }: PageIconProps) {
  if (icon) {
    return (
      <span aria-hidden="true" className={EMOJI[size]}>
        {icon}
      </span>
    )
  }

  const px = SVG[size]
  return (
    <svg
      aria-hidden="true"
      width={px}
      height={px}
      viewBox="0 0 14 14"
      className="text-fg3 shrink-0"
    >
      <rect
        x="3"
        y="2"
        width="8"
        height="10"
        rx="1.5"
        fill="none"
        stroke="currentColor"
        strokeWidth={size === 'sm' ? 1.2 : 0.8}
      />
    </svg>
  )
}
