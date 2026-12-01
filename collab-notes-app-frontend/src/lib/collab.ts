import type { WebsocketProvider } from 'y-websocket'
import type * as Y from 'yjs'
import { API_URL } from '@/api/http'

/*
 * O que a página (T6) e a página pública (T12) dividem sobre a conexão em
 * tempo real do conteúdo: o endereço, a sessão (documento + conexão) e os
 * estados que o topo mostra.
 */

/** O WebSocket fica no mesmo servidor da API: http(s) vira ws(s). */
export const COLLAB_URL = `${API_URL.replace(/^http/, 'ws')}/collab`

export type CollabSession = {
  doc: Y.Doc
  provider: WebsocketProvider
}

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

// Espera entre tentativas de pedir o ticket sem rede ou com o servidor fora
export const RETRY_MIN_MS = 1000
export const RETRY_MAX_MS = 30_000
