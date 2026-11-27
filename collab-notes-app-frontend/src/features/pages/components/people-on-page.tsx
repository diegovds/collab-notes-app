import {
  AvatarOverflow,
  AvatarStack,
  PresenceAvatar,
} from '@/components/presence'
import type { Collaborator } from '../hooks/use-presence'

type PeopleOnPageProps = {
  people: Collaborator[]
  /** Sem conexão ou reconectando: os avatares ficam a 0,4 */
  dimmed: boolean
  /** 28 no topo do desktop; 24 na faixa do celular */
  size: 24 | 28
}

// Até 4 avatares; os demais viram o "+N"
const SHOWN = 4

/**
 * Quem está na página agora (handoff 1b e 6d): a pilha de avatares, cada um
 * com as iniciais na cor da pessoa e o nome ao passar o mouse. A própria
 * pessoa não aparece.
 */
export function PeopleOnPage({ people, dimmed, size }: PeopleOnPageProps) {
  if (people.length === 0) return null
  const hidden = people.length - SHOWN

  return (
    <div
      title="Na página agora"
      className={`flex shrink-0 items-center transition-opacity ${dimmed ? 'opacity-40' : ''}`}
    >
      <span className="sr-only">
        Na página agora: {people.map((person) => person.name).join(', ')}
      </span>
      <AvatarStack>
        {people.slice(0, SHOWN).map((person) => (
          <PresenceAvatar
            key={person.id}
            name={person.name}
            hue={person.hue}
            size={size}
          />
        ))}
        {hidden > 0 && <AvatarOverflow count={hidden} size={size} />}
      </AvatarStack>
    </div>
  )
}
