import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useState } from 'react'
import { IndexeddbPersistence } from 'y-indexeddb'
import { WebsocketProvider } from 'y-websocket'
import * as Y from 'yjs'
import { postCollabTicket } from '@/api/generated/endpoints/collab/collab'
import { getGetPagesIdQueryKey } from '@/api/generated/endpoints/pages/pages'
import { getGetWorkspacesQueryKey } from '@/api/generated/endpoints/workspaces/workspaces'
import { API_URL, ApiError } from '@/api/http'
import {
  claimOfflinePages,
  clearPending,
  markPending,
  offlineDbName,
} from '@/lib/offline-pages'

/**
 * - connecting: abrindo pela primeira vez
 * - saving: conectado, com edição feita aqui ainda saindo para o servidor
 * - synced: conectado e em dia
 * - offline: o navegador está sem rede (pode continuar editando)
 * - reconnecting: tem rede, mas a conexão caiu e está voltando
 */
export type ConnectionStatus =
  | 'connecting'
  | 'saving'
  | 'synced'
  | 'offline'
  | 'reconnecting'

// "Salvando…" fica pelo menos isso depois da última edição: cada tecla sai na
// hora, e sem um mínimo o aviso piscaria rápido demais para ser lido
const SAVING_MIN_MS = 800
// Ainda há bytes na fila do WebSocket: confere de novo depois disso
const SAVING_RECHECK_MS = 200

/**
 * Perda de acesso durante o uso (brief, seção 3.2): o editor trava.
 * - noaccess: removido do workspace ou conta excluída (4403)
 * - deleted: o workspace foi excluído (4404)
 */
export type CollabLock = 'noaccess' | 'deleted'

export type CollabSession = {
  doc: Y.Doc
  provider: WebsocketProvider
}

// O WebSocket fica no mesmo servidor da API: http(s) vira ws(s)
const COLLAB_URL = `${API_URL.replace(/^http/, 'ws')}/collab`

// Espera entre tentativas de pedir o ticket sem rede ou com o servidor fora
const RETRY_MIN_MS = 1000
const RETRY_MAX_MS = 30_000

/**
 * A conexão em tempo real do conteúdo de uma página (Yjs + y-websocket, em
 * `/collab/:pageId?ticket=`).
 *
 * - **Ticket:** o navegador não manda cookies pelo WebSocket, então cada
 *   conexão leva um ticket de 60 s, pedido na hora (`POST /collab/ticket`).
 *   Sem rede, tenta de novo quando ela volta (ou com espera crescente).
 * - **Offline:** o documento também fica no IndexedDB do navegador
 *   (`y-indexeddb`). A edição nunca trava: o que se escreve sem rede fica
 *   salvo, mesmo fechando a aba, e vai para o servidor quando a conexão volta.
 *   Até lá, a página fica marcada como pendente (`lib/offline-pages.ts`).
 * - **Fechamentos do servidor:**
 *   - 4401 (ticket vencido, papel mudou, página arquivada ou restaurada):
 *     busca de novo o papel e a página (o modo leitura acompanha) e reconecta
 *     com um ticket novo;
 *   - 4403 e 4404: não reconecta; a página trava (`lock`).
 */
export function useCollab(pageId: string, userId: string | undefined) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<CollabSession | null>(null)
  const [status, setStatus] = useState<ConnectionStatus>('connecting')
  const [saving, setSaving] = useState(false)
  const [lock, setLock] = useState<CollabLock | null>(null)

  // O papel ou o estado da página mudou no servidor: busca de novo
  const refreshAccess = useEffectEvent(() => {
    queryClient.invalidateQueries({ queryKey: getGetPagesIdQueryKey(pageId) })
    queryClient.invalidateQueries({ queryKey: getGetWorkspacesQueryKey() })
  })

  // Doc, conexão e IndexedDB são recursos de fora do React: criados e
  // destruídos aqui, e os eventos deles viram estado
  useEffect(() => {
    // Sem saber quem está logado, não abre nada (o offline tem dono)
    if (!userId) return
    const doc = new Y.Doc()
    // O documento offline só abre depois de conferir o dono do que está
    // guardado: se for de outra pessoa, é apagado antes (offline-pages.ts)
    let offline: IndexeddbPersistence | null = null
    const provider = new WebsocketProvider(COLLAB_URL, pageId, doc, {
      connect: false,
    })
    let disposed = false
    let locked = false
    let synced = false
    let everSynced = false
    let retryMs = RETRY_MIN_MS
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let savingTimer: ReturnType<typeof setTimeout> | undefined

    const update = () => {
      if (disposed || locked) return
      if (!navigator.onLine) setStatus('offline')
      else if (synced) setStatus('synced')
      else setStatus(everSynced ? 'reconnecting' : 'connecting')
    }

    const stop = (reason: CollabLock) => {
      locked = true
      clearTimeout(retryTimer)
      provider.disconnect()
      setLock(reason)
    }

    const connect = async () => {
      clearTimeout(retryTimer)
      if (disposed || locked) return
      try {
        const { ticket } = await postCollabTicket({ pageId })
        if (disposed || locked) return
        retryMs = RETRY_MIN_MS
        provider.params = { ticket }
        provider.connect()
      } catch (error) {
        // A página sumiu ou o acesso acabou entre um ticket e outro
        if (error instanceof ApiError && error.status === 404) {
          stop('noaccess')
          return
        }
        // Sessão vencida (401) já leva ao login pelo mutator
        if (error instanceof ApiError && error.status === 401) return
        // Sem rede ou servidor fora: tenta de novo mais tarde
        retryTimer = setTimeout(connect, retryMs)
        retryMs = Math.min(retryMs * 2, RETRY_MAX_MS)
      }
    }

    provider.on('sync', (isSynced) => {
      synced = isSynced
      if (isSynced) {
        everSynced = true
        // O servidor tem tudo o que se escreveu aqui: nada pendente
        clearPending(pageId)
      }
      update()
    })
    // Edição feita aqui sem estar sincronizada: fica pendente até sincronizar
    // (sair da conta avisa antes de apagá-la). O que chega do servidor ou do
    // IndexedDB não conta
    //
    // Conectada, a edição sai na hora pelo WebSocket, e o servidor a grava ao
    // receber: "Salvando…" dura enquanto ela ainda está na fila do WebSocket
    // (e um mínimo, para dar tempo de ler)
    const settleSaving = () => {
      if ((provider.ws?.bufferedAmount ?? 0) > 0) {
        savingTimer = setTimeout(settleSaving, SAVING_RECHECK_MS)
        return
      }
      setSaving(false)
    }
    doc.on('update', (_update, origin) => {
      if (origin === provider || origin === offline) return
      if (!synced || !navigator.onLine) {
        markPending(pageId)
        return
      }
      setSaving(true)
      clearTimeout(savingTimer)
      savingTimer = setTimeout(settleSaving, SAVING_MIN_MS)
    })
    provider.on('status', ({ status }) => {
      if (status !== 'connected') synced = false
      update()
    })
    provider.on('closed', ({ code }) => {
      if (code === 4403) return stop('noaccess')
      if (code === 4404) return stop('deleted')
      if (code === 4401) refreshAccess()
      connect()
    })

    // A rede voltou: se estava esperando para pedir o ticket, pede já
    const onOnline = () => {
      update()
      if (!provider.wsconnected && !provider.wsconnecting) connect()
    }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', update)

    claimOfflinePages(userId).then(() => {
      if (!disposed)
        offline = new IndexeddbPersistence(offlineDbName(pageId), doc)
    })

    setSession({ doc, provider })
    setLock(null)
    update()
    connect()

    return () => {
      disposed = true
      clearTimeout(retryTimer)
      clearTimeout(savingTimer)
      setSaving(false)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', update)
      provider.destroy()
      offline?.destroy()
      doc.destroy()
    }
  }, [pageId, userId])

  return {
    session,
    // Sem conexão, o estado dela vence (a edição fica pendente, não salvando)
    status: status === 'synced' && saving ? ('saving' as const) : status,
    lock,
  }
}
