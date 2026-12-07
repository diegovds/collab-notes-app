import type { FastifyBaseLogger } from 'fastify'
import * as decoding from 'lib0/decoding'
import * as encoding from 'lib0/encoding'
import type { RawData, WebSocket } from 'ws'
import * as awarenessProtocol from 'y-protocols/awareness'
import * as syncProtocol from 'y-protocols/sync'
import * as Y from 'yjs'
import * as persistence from './collab.persistence.js'
import type { CollabRole } from './collab.service.js'

const MESSAGE_SYNC = 0
const MESSAGE_AWARENESS = 1
const PERSISTENCE_ORIGIN = Symbol('persistence')

const FLUSH_INTERVAL_MS = 2_000 // agrupa updates antes de gravar
const COMPACT_EVERY = 200 // gravações até gerar um snapshot
const PING_INTERVAL_MS = 30_000

export const EDITOR_FRAGMENT = 'document-store' // igual ao do front

// O "sub" de um ticket de link de compartilhamento é "share:<id do link>"
export const SHARE_SUBJECT_PREFIX = 'share:'

// Fora do documento: userId (sub do ticket) para poder desconectar alguém
// removido do workspace
type Connection = {
  role: CollabRole
  userId: string
  awarenessIds: Set<number>
}

type AwarenessChange = {
  added: number[]
  updated: number[]
  removed: number[]
}

/** Fora do documento: a página foi apagada (workspace excluído, por exemplo). */
export class PageGoneError extends Error {}

// Maior atraso aceito pelo setTimeout (~24,8 dias); acima disso ele dispara
// na hora. Prazos maiores são reagendados em etapas.
const MAX_TIMEOUT_MS = 2_147_483_647

/** Roda fn na data indicada. Devolve uma função que cancela. */
export function scheduleAt(when: Date, fn: () => void) {
  let timer: NodeJS.Timeout | undefined
  const arm = () => {
    const delay = when.getTime() - Date.now()
    if (delay <= 0) return fn()
    timer = setTimeout(arm, Math.min(delay, MAX_TIMEOUT_MS))
    timer.unref()
  }
  arm()
  return () => clearTimeout(timer)
}

function toUint8Array(data: RawData) {
  if (Array.isArray(data)) return new Uint8Array(Buffer.concat(data))
  return new Uint8Array(data as ArrayBuffer)
}

export function extractPlainText(doc: Y.Doc) {
  return doc
    .getXmlFragment(EDITOR_FRAGMENT)
    .toString()
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100_000)
}

export class SharedDoc {
  readonly doc = new Y.Doc()
  readonly awareness = new awarenessProtocol.Awareness(this.doc)
  onIdle: () => void = () => {}

  private readonly connections = new Map<WebSocket, Connection>()
  private pendingUpdates: Uint8Array[] = []
  private flushTimer: NodeJS.Timeout | null = null
  private updatesSinceSnapshot = 0
  // Fora do documento: página arquivada não aceita alterações de ninguém
  private readOnly = false
  // Fora do documento: página apagada; nada mais é gravado
  private discarded = false
  // Fila que garante que gravações e compactações nunca rodam em paralelo
  private queue: Promise<void> = Promise.resolve()

  private constructor(
    readonly pageId: string,
    private readonly log: FastifyBaseLogger,
  ) {
    this.awareness.setLocalState(null) // o servidor não tem cursor
    this.doc.on('update', this.onDocUpdate)
    this.awareness.on('update', this.onAwarenessUpdate)
  }

  static async load(pageId: string, log: FastifyBaseLogger) {
    const shared = new SharedDoc(pageId, log)
    const status = await persistence.findPageStatus(pageId)
    if (!status) throw new PageGoneError()
    shared.readOnly = status.archived
    const { state, updatesSinceSnapshot } = await persistence.loadPage(pageId)
    if (state) Y.applyUpdate(shared.doc, state, PERSISTENCE_ORIGIN)
    shared.updatesSinceSnapshot = updatesSinceSnapshot
    return shared
  }

  get size() {
    return this.connections.size
  }

  addConnection(
    socket: WebSocket,
    role: CollabRole,
    userId: string,
    expiresAt: Date | null = null,
  ) {
    this.connections.set(socket, { role, userId, awarenessIds: new Set() })

    // Fora do documento: conexão por link com validade cai quando ele expira
    if (expiresAt) {
      const cancel = scheduleAt(expiresAt, () => {
        this.removeConnection(socket)
        socket.close(4403, 'link expired')
      })
      socket.on('close', cancel)
    }

    socket.on('message', (data: RawData) =>
      this.handleMessage(socket, toUint8Array(data)),
    )
    socket.on('close', () => this.removeConnection(socket))

    // Detecta conexões mortas (ex.: notebook que entrou em suspensão)
    let alive = true
    socket.on('pong', () => {
      alive = true
    })
    const ping = setInterval(() => {
      if (!alive) return socket.terminate()
      alive = false
      socket.ping()
    }, PING_INTERVAL_MS)
    socket.on('close', () => clearInterval(ping))

    // Passo 1 do sync: "este é o meu vetor de estado, me mande o que falta"
    const encoder = encoding.createEncoder()
    encoding.writeVarUint(encoder, MESSAGE_SYNC)
    syncProtocol.writeSyncStep1(encoder, this.doc)
    this.send(socket, encoding.toUint8Array(encoder))

    // Envia quem já está na página (cursores e nomes)
    const states = this.awareness.getStates()
    if (states.size > 0) {
      const awarenessEncoder = encoding.createEncoder()
      encoding.writeVarUint(awarenessEncoder, MESSAGE_AWARENESS)
      encoding.writeVarUint8Array(
        awarenessEncoder,
        awarenessProtocol.encodeAwarenessUpdate(this.awareness, [
          ...states.keys(),
        ]),
      )
      this.send(socket, encoding.toUint8Array(awarenessEncoder))
    }
  }

  /**
   * Fora do documento: fecha as conexões de um usuário (removido do workspace
   * ou com papel alterado). Para de aceitar updates dele na hora.
   */
  disconnectUser(userId: string, code: number, reason: string) {
    this.closeWhere((conn) => conn.userId === userId, code, reason)
  }

  /**
   * Fora do documento: arquivar deixa a página só leitura para todos;
   * restaurar libera de novo. Quem pode editar é desconectado com 4401 para
   * o front pedir um ticket novo e saber se pode ou não editar.
   *
   * Ao arquivar, quem entrou por link de compartilhamento (leitor ou editor)
   * cai com 4403: página na lixeira não abre por link, então reconectar não
   * adiantaria. Sem isso, um leitor por link continuaria lendo a página.
   */
  setReadOnly(value: boolean) {
    if (this.readOnly === value) return
    this.readOnly = value
    if (value) {
      this.closeWhere(
        (conn) => conn.userId.startsWith(SHARE_SUBJECT_PREFIX),
        4403,
        'link inactive',
      )
    }
    this.closeWhere((conn) => conn.role !== 'viewer', 4401, 'read only changed')
  }

  /** Fora do documento: a página foi apagada. Fecha tudo sem gravar. */
  discard() {
    this.discarded = true
    this.onIdle = () => {}
    if (this.flushTimer) clearTimeout(this.flushTimer)
    this.flushTimer = null
    this.pendingUpdates = []
    this.closeWhere(() => true, 4404, 'page deleted')
    this.awareness.destroy()
    this.doc.destroy()
  }

  private closeWhere(
    predicate: (conn: Connection) => boolean,
    code: number,
    reason: string,
  ) {
    for (const [socket, conn] of this.connections) {
      if (!predicate(conn)) continue
      this.removeConnection(socket)
      socket.close(code, reason)
    }
  }

  handleMessage(socket: WebSocket, data: Uint8Array) {
    const conn = this.connections.get(socket)
    if (!conn) return

    try {
      const decoder = decoding.createDecoder(data)
      const messageType = decoding.readVarUint(decoder)

      if (messageType === MESSAGE_SYNC) {
        // Viewer pode pedir o estado (step 1), mas não pode enviar alterações.
        // Fora do documento: em página arquivada, ninguém pode.
        if (
          (conn.role === 'viewer' || this.readOnly) &&
          decoding.peekVarUint(decoder) !== syncProtocol.messageYjsSyncStep1
        ) {
          return
        }

        const encoder = encoding.createEncoder()
        encoding.writeVarUint(encoder, MESSAGE_SYNC)
        syncProtocol.readSyncMessage(decoder, encoder, this.doc, socket)
        if (encoding.length(encoder) > 1) {
          this.send(socket, encoding.toUint8Array(encoder))
        }
      } else if (messageType === MESSAGE_AWARENESS) {
        awarenessProtocol.applyAwarenessUpdate(
          this.awareness,
          decoding.readVarUint8Array(decoder),
          socket,
        )
      }
    } catch (error) {
      this.log.warn({ err: error, pageId: this.pageId }, 'mensagem inválida')
      socket.close(1007, 'invalid message')
    }
  }

  /** Grava os updates pendentes (e compacta, se for a hora). */
  flush() {
    return this.enqueueTask(async () => {
      if (this.discarded) return
      if (this.flushTimer) {
        clearTimeout(this.flushTimer)
        this.flushTimer = null
      }
      if (this.pendingUpdates.length === 0) return

      const batch = this.pendingUpdates
      this.pendingUpdates = []
      try {
        await persistence.appendUpdate(this.pageId, Y.mergeUpdates(batch))
      } catch (error) {
        this.pendingUpdates.unshift(...batch) // tenta de novo no próximo flush
        throw error
      }

      this.updatesSinceSnapshot += 1
      if (this.updatesSinceSnapshot >= COMPACT_EVERY) await this.compactNow()
    })
  }

  /**
   * Salva tudo, gera um snapshot e libera a memória. O snapshot só sai se o
   * documento mudou desde o último: edições desta sessão ou pendentes no
   * banco ao carregar (o contador soma as duas). Sem isso, só abrir uma
   * página para ler criava uma versão igual à anterior no histórico.
   */
  async destroy() {
    if (this.discarded) return
    await this.flush()
    await this.enqueueTask(async () => {
      if (this.updatesSinceSnapshot > 0) await this.compactNow()
    })
    this.awareness.destroy()
    this.doc.destroy()
  }

  private async compactNow() {
    if (this.discarded) return
    await persistence.compact(
      this.pageId,
      Y.encodeStateAsUpdate(this.doc),
      extractPlainText(this.doc),
    )
    this.updatesSinceSnapshot = 0
  }

  private enqueueTask(task: () => Promise<void>) {
    const run = this.queue.then(task)
    this.queue = run.catch((error) =>
      this.log.error({ err: error, pageId: this.pageId }, 'falha ao persistir'),
    )
    return run
  }

  private onDocUpdate = (update: Uint8Array, origin: unknown) => {
    if (origin !== PERSISTENCE_ORIGIN) {
      this.pendingUpdates.push(update)
      this.flushTimer ??= setTimeout(() => {
        this.flush().catch(() => {}) // erro já registrado na fila
      }, FLUSH_INTERVAL_MS)
    }

    const encoder = encoding.createEncoder()
    encoding.writeVarUint(encoder, MESSAGE_SYNC)
    syncProtocol.writeUpdate(encoder, update)
    this.broadcast(encoding.toUint8Array(encoder))
  }

  private onAwarenessUpdate = (
    { added, updated, removed }: AwarenessChange,
    origin: unknown,
  ) => {
    const conn = this.connections.get(origin as WebSocket)
    if (conn) {
      for (const id of added) conn.awarenessIds.add(id)
      for (const id of removed) conn.awarenessIds.delete(id)
    }

    const encoder = encoding.createEncoder()
    encoding.writeVarUint(encoder, MESSAGE_AWARENESS)
    encoding.writeVarUint8Array(
      encoder,
      awarenessProtocol.encodeAwarenessUpdate(this.awareness, [
        ...added,
        ...updated,
        ...removed,
      ]),
    )
    this.broadcast(encoding.toUint8Array(encoder))
  }

  private removeConnection(socket: WebSocket) {
    const conn = this.connections.get(socket)
    if (!conn) return
    this.connections.delete(socket)

    // Remove o cursor de quem saiu
    awarenessProtocol.removeAwarenessStates(
      this.awareness,
      [...conn.awarenessIds],
      null,
    )
    if (this.connections.size === 0) this.onIdle()
  }

  private send(socket: WebSocket, message: Uint8Array) {
    if (socket.readyState !== socket.OPEN) {
      this.removeConnection(socket)
      return
    }
    socket.send(message, (error) => {
      if (error) this.removeConnection(socket)
    })
  }

  private broadcast(message: Uint8Array) {
    for (const socket of this.connections.keys()) this.send(socket, message)
  }
}
