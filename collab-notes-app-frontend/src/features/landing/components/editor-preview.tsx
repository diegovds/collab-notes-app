import {
  AvatarStack,
  PresenceAvatar,
  PresenceCursor,
  PresenceSelection,
} from '@/components/presence'
import { MockWindow } from './mock-window'

// Pessoas da ilustração (as do handoff), com matizes fixos da paleta
const MARINA = { name: 'Marina Couto', hue: 345 }
const BRUNO = { name: 'Bruno', hue: 240 }
const ANA = { name: 'Ana Ribeiro', hue: 165 }

const TREE = [
  { title: 'Visão geral', level: 0 },
  { title: 'Plano de lançamento', level: 0, open: true },
  { title: 'Checklist da semana', level: 1 },
  { title: 'Textos da página', level: 1 },
  { title: 'Reuniões', level: 0 },
  { title: 'Decisões', level: 0 },
]

const CHECKLIST = [
  { text: 'Fechar o texto do anúncio', done: true },
  { text: 'Revisar a lista de mudanças', done: true },
  { text: 'Gravar o vídeo de 2 minutos', done: false, cursor: BRUNO },
  { text: 'Avisar o suporte um dia antes', done: false },
]

/** O editor com a árvore de páginas e duas pessoas escrevendo juntas. */
export function EditorPreview() {
  return (
    <MockWindow
      label="A página Plano de lançamento aberta no editor, com Marina Couto e Bruno escrevendo ao mesmo tempo"
      bar={
        <>
          <span className="min-w-0 truncate">
            Produto <span className="text-fg3">/</span>{' '}
            <b className="text-fg font-medium">Plano de lançamento</b>
          </span>
          <span className="flex-1" />
          <span className="text-ok hidden items-center gap-1.5 font-mono text-[10.5px] tracking-[0.05em] uppercase sm:flex">
            <i className="bg-ok size-1.5 rounded-full" />
            Conectado
          </span>
          <AvatarStack>
            <PresenceAvatar {...MARINA} />
            <PresenceAvatar {...BRUNO} />
            <PresenceAvatar {...ANA} />
          </AvatarStack>
        </>
      }
    >
      <div className="grid h-full md:grid-cols-[220px_minmax(0,1fr)]">
        <div className="border-line bg-side hidden flex-col gap-0.5 border-r p-3 text-[13.5px] md:flex">
          <p className="text-fg3 m-0 px-2 pt-1 pb-2 font-mono text-[10.5px] tracking-[0.05em] uppercase">
            Produto
          </p>
          {TREE.map((page) => (
            <span
              key={page.title}
              style={{ paddingLeft: 8 + page.level * 18 }}
              className={`flex h-[30px] items-center gap-2 truncate rounded-md pr-2 ${
                page.open ? 'bg-active text-fg font-medium' : 'text-fg2'
              }`}
            >
              <i className="border-fg3 size-3 shrink-0 rounded-[3px] border" />
              {page.title}
            </span>
          ))}
        </div>
        <div className="flex flex-col gap-3 px-5 pt-6 pb-8 text-[15px] leading-[1.65] sm:px-10 sm:pt-8">
          <h3 className="m-0 text-[26px] leading-[1.15] font-bold tracking-[-0.02em] sm:text-[32px]">
            Plano de lançamento
          </h3>
          <p className="text-fg m-0 mt-2">
            Lançamos a versão nova para os primeiros clientes na{' '}
            <PresenceSelection hue={MARINA.hue}>
              segunda semana de dezembro
            </PresenceSelection>
            <PresenceCursor {...MARINA} />, depois de duas semanas de testes com
            a equipe.
          </p>
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {CHECKLIST.map((item) => (
              <li
                key={item.text}
                className={`flex items-center gap-2.5 ${item.done ? 'text-fg3 line-through' : ''}`}
              >
                <i
                  className={`size-4 shrink-0 rounded-[4px] border-[1.5px] ${
                    item.done ? 'border-accent bg-accent' : 'border-fg3'
                  }`}
                />
                <span>
                  {item.text}
                  {item.cursor && <PresenceCursor {...item.cursor} />}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </MockWindow>
  )
}
