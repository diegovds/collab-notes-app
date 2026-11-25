import type { ReactNode } from 'react'

type SectionIntroProps = {
  /** Rótulo em mono acima do título */
  eyebrow: string
  id: string
  title: ReactNode
  lead?: ReactNode
}

/** Abertura das seções da landing: rótulo, título e uma linha. */
export function SectionIntro({ eyebrow, id, title, lead }: SectionIntroProps) {
  return (
    <div className="flex max-w-xl flex-col gap-3">
      <p className="text-accent m-0 font-mono text-[11px] tracking-[0.06em] uppercase">
        {eyebrow}
      </p>
      <h2
        id={id}
        className="m-0 text-[30px] leading-[1.15] font-bold tracking-[-0.02em] sm:text-[36px]"
      >
        {title}
      </h2>
      {lead && <p className="text-fg2 m-0 text-base leading-[1.65]">{lead}</p>}
    </div>
  )
}
