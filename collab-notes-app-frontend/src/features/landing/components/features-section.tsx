import type { ReactNode } from 'react'
import { PresenceCursor, PresenceSelection } from '@/components/presence'
import { RoleBadge } from '@/components/role-label'

// Pessoas e cores das telas do handoff (paleta: --p1 e --p6)
const MARINA = { name: 'Marina', hue: 60 }
const RAFAEL = { name: 'Rafael', hue: 240 }

const FEATURES = [
  {
    title: 'Edição em tempo real',
    text: 'Várias pessoas na mesma página, cada uma com sua cor. Sem conexão, você continua escrevendo e as edições são enviadas quando ela voltar.',
    visual: (
      <Card className="items-center px-4.5 text-[15px]">
        <span>
          reduzir o tempo de{' '}
          <PresenceSelection hue={MARINA.hue}>onboarding</PresenceSelection>
          <PresenceCursor {...MARINA} /> em 4 min
          <PresenceCursor {...RAFAEL} labelBelow />
        </span>
      </Card>
    ),
  },
  {
    title: 'Workspaces e papéis',
    text: 'Páginas e subpáginas numa árvore que você reorganiza arrastando. Cada membro é owner, editor ou leitor.',
    visual: (
      <Card className="flex-col justify-center gap-1.5 px-4.5 text-[13.5px]">
        <TreeLine badge={<RoleBadge value="owner" />}>🗺️ Roadmap 2027</TreeLine>
        <TreeLine nested badge={<RoleBadge value="editor" />}>
          📅 Planejamento Q1
        </TreeLine>
        <TreeLine nested muted badge={<RoleBadge value="viewer" />}>
          Planejamento Q2
        </TreeLine>
      </Card>
    ),
  },
  {
    title: 'Histórico e lixeira',
    text: 'Versões gravadas automaticamente, para ver e restaurar como cópia. Páginas arquivadas vão para a lixeira e voltam quando você quiser.',
    visual: (
      <Card className="flex-col justify-center gap-0.5 px-2.5 text-[13.5px]">
        <Version time="14:32" meta="12,4 KB" />
        <Version time="11:47" meta="Prévia" selected />
        <Version time="09:05" meta="9,6 KB" />
      </Card>
    ),
  },
  {
    title: 'Links para uma página',
    text: 'Mostre uma página a quem não é membro, para ler ou editar, com validade opcional. Revogue quando quiser.',
    visual: (
      <Card className="flex-col justify-center gap-2 px-3.5">
        <span className="border-line bg-bg truncate rounded-[7px] border px-2.5 py-1.75 font-mono text-[11.5px]">
          notes.atlas.app/share/q8Zr2Lk4vN0p
        </span>
        <span className="text-fg2 font-mono text-[10.5px] uppercase">
          Leitor · expira em 7 dias
        </span>
      </Card>
    ),
  },
]

/**
 * As quatro funções sobre o fundo --side (handoff 7a), cada uma com um
 * trecho da interface de verdade. Quatro colunas no desktop; uma no celular.
 */
export function FeaturesSection() {
  return (
    <section aria-label="Funções" className="border-line bg-side border-t">
      <div className="mx-auto grid w-full max-w-[1120px] grid-cols-1 gap-10 px-5 py-12 sm:grid-cols-2 md:px-8 md:py-20 lg:grid-cols-4 lg:gap-8">
        {FEATURES.map((feature) => (
          <div key={feature.title} className="flex flex-col gap-3.5">
            {feature.visual}
            <h2 className="m-0 text-[19px] font-[650] tracking-[-0.01em]">
              {feature.title}
            </h2>
            <p className="text-fg2 m-0 text-[14.5px] leading-[1.6]">
              {feature.text}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}

function Card({
  className,
  children,
}: {
  className: string
  children: ReactNode
}) {
  return (
    <div
      aria-hidden="true"
      className={`border-line bg-surface flex h-24 overflow-hidden rounded-xl border ${className}`}
    >
      {children}
    </div>
  )
}

type TreeLineProps = {
  badge: ReactNode
  nested?: boolean
  muted?: boolean
  children: ReactNode
}

function TreeLine({ badge, nested, muted, children }: TreeLineProps) {
  return (
    <span
      className={`flex items-center gap-2 ${nested ? 'pl-4.5' : ''} ${muted ? 'text-fg2' : ''}`}
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {badge}
    </span>
  )
}

type VersionProps = { time: string; meta: string; selected?: boolean }

function Version({ time, meta, selected = false }: VersionProps) {
  return (
    <span
      className={`flex justify-between rounded-md px-2 py-1.25 ${selected ? 'bg-active font-semibold' : ''}`}
    >
      <span>{time}</span>
      <span
        className={`font-mono uppercase ${selected ? 'text-accent text-[10px] font-bold' : 'text-fg3 text-[11px]'}`}
      >
        {meta}
      </span>
    </span>
  )
}
