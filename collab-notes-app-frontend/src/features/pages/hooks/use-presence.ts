import { useEffect, useState } from 'react'
import type { CollabSession } from './use-collab'

/** Uma pessoa na página, como o editor dela anuncia (awareness do Yjs). */
export type Collaborator = { id: string; name: string; hue: number }

// O que cada editor põe no awareness (page-editor.tsx, `user`)
type AwarenessUser = Partial<Collaborator> & { name?: string }

type AwarenessChanges = {
  added: number[]
  updated: number[]
  removed: number[]
}

/**
 * Quem está na página agora, fora a própria pessoa (brief, T6). Vem do
 * awareness do Yjs: cada aba anuncia o seu `user`. A mesma pessoa em duas
 * abas aparece uma vez só.
 *
 * Sem conexão, o y-websocket apaga as outras pessoas do awareness; aqui a
 * lista fica congelada até reconectar, para os avatares continuarem à
 * mostra, esmaecidos (handoff: opacidade 0,4 sem conexão ou reconectando).
 */
export function usePresence(
  session: CollabSession | null,
  selfId: string | undefined,
) {
  const [people, setPeople] = useState<Collaborator[]>([])

  // O awareness é um objeto de fora do React: assinatura em efeito
  useEffect(() => {
    if (!session) return
    const { awareness } = session.provider

    const read = () => {
      // Desconectado: mantém quem estava (o y-websocket limpou o awareness)
      if (!session.provider.wsconnected) return
      const seen = new Map<string, Collaborator>()
      for (const state of awareness.getStates().values()) {
        const user = state.user as AwarenessUser | undefined
        if (!user?.id || !user.name || user.hue === undefined) continue
        if (user.id === selfId || seen.has(user.id)) continue
        seen.set(user.id, { id: user.id, name: user.name, hue: user.hue })
      }
      const next = [...seen.values()]
      // Só troca o estado se mudou quem está (o awareness muda a cada cursor)
      setPeople((current) => (sameIds(current, next) ? current : next))
    }

    // Mudança só no próprio cliente (cursor dele, ou o editor anunciando o
    // usuário ao ser criado, ainda no render) não muda quem aparece: é
    // ignorada, sem atualizar estado no meio do render de outro componente
    const onChange = ({ added, updated, removed }: AwarenessChanges) => {
      const others = [...added, ...updated, ...removed].some(
        (clientId) => clientId !== awareness.clientID,
      )
      if (others) read()
    }

    read()
    awareness.on('change', onChange)
    // Reconectou: lê de novo, mesmo que ninguém tenha mexido ainda
    session.provider.on('status', read)
    return () => {
      awareness.off('change', onChange)
      session.provider.off('status', read)
    }
  }, [session, selfId])

  return people
}

function sameIds(a: Collaborator[], b: Collaborator[]) {
  return (
    a.length === b.length &&
    a.every(
      (person, index) =>
        person.id === b[index].id && person.name === b[index].name,
    )
  )
}
