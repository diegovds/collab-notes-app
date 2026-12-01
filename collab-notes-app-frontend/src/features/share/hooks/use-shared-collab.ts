import { useEffect, useState } from 'react'
import { WebsocketProvider } from 'y-websocket'
import * as Y from 'yjs'
import { postShareTokenTicket } from '@/api/generated/endpoints/share-links/share-links'
import { ApiError } from '@/api/http'
import {
  COLLAB_URL,
  type CollabSession,
  type ConnectionStatus,
  RETRY_MAX_MS,
  RETRY_MIN_MS,
} from '@/lib/collab'

/**
 * Como a conexão por link acaba (brief, T12):
 * - inactive: link revogado, vencido ou página na lixeira (o mesmo estado,
 *   sem dizer o motivo); o conteúdo que já está aqui fica para ler;
 * - deleted: a página foi excluída.
 */
export type SharedEnd = 'inactive' | 'deleted'

/**
 * O conteúdo da página aberta por link, em tempo real (`/collab/:pageId`).
 * Como a página da T6, mas para quem não tem conta:
 * - o ticket vem do token (`POST /share/:token/ticket`), um novo a cada
 *   conexão; o ticket diz o papel (o servidor só aceita edição de link de
 *   Editor);
 * - não há cópia offline: o convidado não tem conta, e nada fica guardado
 *   neste navegador;
 * - 4403 (link revogado, vencido ou página na lixeira) e 4404 (página
 *   excluída) encerram; 4401 (ticket vencido) pede outro.
 */
export function useSharedCollab(token: string, pageId: string | undefined) {
  const [session, setSession] = useState<CollabSession | null>(null)
  const [status, setStatus] = useState<ConnectionStatus>('connecting')
  const [ended, setEnded] = useState<SharedEnd | null>(null)

  // Doc e conexão são recursos de fora do React: criados e destruídos aqui
  useEffect(() => {
    if (!pageId) return
    const doc = new Y.Doc()
    const provider = new WebsocketProvider(COLLAB_URL, pageId, doc, {
      connect: false,
    })
    let disposed = false
    let over = false
    let synced = false
    let everSynced = false
    let retryMs = RETRY_MIN_MS
    let retryTimer: ReturnType<typeof setTimeout> | undefined

    const update = () => {
      if (disposed || over) return
      if (!navigator.onLine) setStatus('offline')
      else if (synced) setStatus('synced')
      else setStatus(everSynced ? 'reconnecting' : 'connecting')
    }

    const end = (reason: SharedEnd) => {
      over = true
      clearTimeout(retryTimer)
      provider.disconnect()
      setEnded(reason)
    }

    const connect = async () => {
      clearTimeout(retryTimer)
      if (disposed || over) return
      try {
        const { ticket } = await postShareTokenTicket(token)
        if (disposed || over) return
        retryMs = RETRY_MIN_MS
        provider.params = { ticket }
        provider.connect()
      } catch (error) {
        // O link deixou de valer entre um ticket e outro
        if (error instanceof ApiError && error.status === 404) {
          end('inactive')
          return
        }
        retryTimer = setTimeout(connect, retryMs)
        retryMs = Math.min(retryMs * 2, RETRY_MAX_MS)
      }
    }

    provider.on('sync', (isSynced) => {
      synced = isSynced
      if (isSynced) everSynced = true
      update()
    })
    provider.on('status', ({ status }) => {
      if (status !== 'connected') synced = false
      update()
    })
    provider.on('closed', ({ code }) => {
      if (code === 4403) return end('inactive')
      if (code === 4404) return end('deleted')
      connect()
    })

    const onOnline = () => {
      update()
      if (!provider.wsconnected && !provider.wsconnecting) connect()
    }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', update)

    setSession({ doc, provider })
    setEnded(null)
    update()
    connect()

    return () => {
      disposed = true
      clearTimeout(retryTimer)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', update)
      provider.destroy()
      doc.destroy()
    }
  }, [token, pageId])

  return { session, status, ended }
}
