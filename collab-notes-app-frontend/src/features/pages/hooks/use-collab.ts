import { useEffect, useState } from 'react'
import { WebsocketProvider } from 'y-websocket'
import * as Y from 'yjs'
import { postCollabTicket } from '@/api/generated/endpoints/collab/collab'
import { API_URL, ApiError } from '@/api/http'

export type ConnectionStatus = 'connecting' | 'synced'

export type CollabSession = {
  doc: Y.Doc
  provider: WebsocketProvider
}

// O WebSocket fica no mesmo servidor da API: http(s) vira ws(s)
const COLLAB_URL = `${API_URL.replace(/^http/, 'ws')}/collab`

/**
 * A conexão em tempo real do conteúdo de uma página (Yjs + y-websocket, em
 * `/collab/:pageId?ticket=`). O navegador não manda cookies de sessão pelo
 * WebSocket, então cada conexão leva um ticket de 60 s, pedido na hora
 * (`POST /collab/ticket`).
 *
 * Quando o servidor fecha com 4401 (ticket vencido, papel mudou, página
 * arquivada ou restaurada), pede um ticket novo e reconecta. 4403 (perdeu o
 * acesso) e 4404 (página apagada) não reconectam: ficam em `closedCode`.
 */
export function useCollab(pageId: string) {
  const [session, setSession] = useState<CollabSession | null>(null)
  const [status, setStatus] = useState<ConnectionStatus>('connecting')
  const [closedCode, setClosedCode] = useState<number | null>(null)

  // Doc e conexão são recursos de fora do React: criados e destruídos aqui
  useEffect(() => {
    const doc = new Y.Doc()
    const provider = new WebsocketProvider(COLLAB_URL, pageId, doc, {
      connect: false,
    })
    let disposed = false

    const connect = async () => {
      try {
        const { ticket } = await postCollabTicket({ pageId })
        if (disposed) return
        provider.params = { ticket }
        provider.connect()
      } catch (error) {
        // Sem ticket porque a página sumiu ou o acesso acabou (404). Sem
        // rede, a página segue "conectando" (a volta da rede é da parte 4b)
        if (error instanceof ApiError && error.status === 404) {
          setClosedCode(4404)
        }
      }
    }

    provider.on('sync', (synced) => {
      if (synced) setStatus('synced')
    })
    provider.on('status', ({ status }) => {
      if (status !== 'connected') setStatus('connecting')
    })
    provider.on('closed', ({ code }) => {
      if (code === 4401) {
        connect()
      } else {
        setClosedCode(code)
      }
    })

    setSession({ doc, provider })
    setStatus('connecting')
    setClosedCode(null)
    connect()

    return () => {
      disposed = true
      provider.destroy()
      doc.destroy()
    }
  }, [pageId])

  return { session, status, closedCode }
}
