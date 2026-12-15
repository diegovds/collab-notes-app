import {
  AvatarStack,
  PresenceAvatar,
  PresenceCursor,
  PresenceSelection,
} from '@/components/presence'

// As mesmas pessoas e cores da landing (Marina --p2, Rafael --p7)
const MARINA = { name: 'Marina', hue: 60 }
const RAFAEL = { name: 'Rafael', hue: 240 }

/**
 * Painel do login e do cadastro: um trecho de página com duas pessoas
 * editando, montado com as peças de presença do editor (não é imagem). É
 * decorativo: o AuthShell o esconde dos leitores de tela.
 */
export function PagePeek() {
  return (
    <div className="border-line bg-surface flex w-full max-w-110 flex-col rounded-2xl border shadow-[0_16px_40px_rgba(0,0,0,.08)]">
      <div className="border-line flex items-center justify-between gap-3 border-b px-5 py-3">
        <span className="text-fg2 truncate text-[13px]">
          Roadmap 2027 / <span className="text-fg">Planejamento Q1</span>
        </span>
        <span className="flex shrink-0 items-center gap-3">
          <span className="text-fg2 flex items-center gap-1.5 text-[12px]">
            <span className="bg-ok size-1.5 rounded-full" />
            Sincronizado
          </span>
          <AvatarStack>
            <PresenceAvatar name="Marina Couto" hue={MARINA.hue} size={24} />
            <PresenceAvatar name="Rafael Lima" hue={RAFAEL.hue} size={24} />
          </AvatarStack>
        </span>
      </div>
      <div className="flex flex-col gap-4 px-7 pt-8 pb-10">
        <span className="text-2xl/[1.2] font-semibold tracking-[-0.02em]">
          Planejamento Q1
        </span>
        <p className="m-0 text-[15px] leading-[1.7]">
          {/* Os dois cursores ficam em linhas de borda (a primeira do
              parágrafo e a última tarefa), para a etiqueta não cobrir texto */}
          <PresenceSelection hue={MARINA.hue}>
            Objetivo do trimestre
          </PresenceSelection>
          <PresenceCursor {...MARINA} />: reduzir o tempo de onboarding de novos
          workspaces de 9 para 4 minutos, sem perder a taxa de ativação da
          primeira semana.
        </p>
        <span className="text-[17px] font-semibold">Entregas</span>
        <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[15px]">
          <Task done>Novo fluxo de boas-vindas</Task>
          <Task>Histórico de versões com prévia</Task>
          <Task>
            Links de compartilhamento com validade
            <PresenceCursor {...RAFAEL} labelBelow />
          </Task>
        </ul>
      </div>
    </div>
  )
}

function Task({
  done = false,
  children,
}: {
  done?: boolean
  children: React.ReactNode
}) {
  return (
    <li className="flex items-center gap-2.5">
      <span
        className={`grid size-4 shrink-0 place-items-center rounded-[4px] border ${done ? 'border-fg2 bg-fg2 text-bg' : 'border-fg3'}`}
      >
        {done && (
          <svg
            aria-hidden="true"
            viewBox="0 0 12 12"
            className="size-3"
            fill="none"
          >
            <path
              d="M2.5 6.2 5 8.5l4.5-5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </span>
      <span className={done ? 'text-fg3 line-through' : ''}>{children}</span>
    </li>
  )
}
