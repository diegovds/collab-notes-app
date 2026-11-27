import type { GetWorkspacesWorkspaceIdMembers200Item } from '@/api/generated/model'

export type Member = GetWorkspacesWorkspaceIdMembers200Item

export const LAST_OWNER_REASON = 'O workspace precisa ter pelo menos um owner'
export const ASK_OWNER_REASON = 'Peça a um owner para remover você'

/**
 * O que cada linha de Membros mostra (brief T14; handoff 3l, 3m e 3o):
 * - role: `select` (owner muda o papel), `locked` (o último owner não pode se
 *   rebaixar) ou `text` (quem não é owner só lê);
 * - action: Remover (owner, nos outros) ou Sair do workspace (na própria
 *   linha), com `disabledReason` quando a ação existe mas não pode.
 */
export type MemberRowRules = {
  role: 'select' | 'locked' | 'text'
  action: { kind: 'remove' | 'leave'; disabledReason?: string } | null
}

type Context = {
  /** Quem está vendo é owner */
  isOwner: boolean
  /** Quem está vendo (id) */
  meId: string | undefined
  /** Quantos owners o workspace tem */
  ownerCount: number
}

export function memberRowRules(
  member: Member,
  { isOwner, meId, ownerCount }: Context,
): MemberRowRules {
  const isMe = member.userId === meId

  if (!isOwner) {
    // Editor e leitor não saem sozinhos: a ação aparece desabilitada
    return {
      role: 'text',
      action: isMe ? { kind: 'leave', disabledReason: ASK_OWNER_REASON } : null,
    }
  }

  if (!isMe) return { role: 'select', action: { kind: 'remove' } }

  // O próprio owner: só sai (ou se rebaixa) se houver outro owner
  const lastOwner = ownerCount <= 1
  return {
    role: lastOwner ? 'locked' : 'select',
    action: {
      kind: 'leave',
      disabledReason: lastOwner ? LAST_OWNER_REASON : undefined,
    },
  }
}

const MONTHS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
]

/** "mar 2025": desde quando é membro (handoff 3l). */
export function memberSince(iso: string) {
  const date = new Date(iso)
  return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}

/** "Rafael Lima" → "Rafael", para o texto das confirmações. */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name
