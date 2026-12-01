import { useQueryClient } from '@tanstack/react-query'
import { usePathname } from 'next/navigation'
import { useEffect, useEffectEvent } from 'react'
import { postWorkspacesWorkspaceIdEventsTicket } from '@/api/generated/endpoints/events/events'
import {
  getGetWorkspacesWorkspaceIdMembersQueryKey,
  getWorkspacesWorkspaceIdMembers,
} from '@/api/generated/endpoints/members/members'
import {
  getGetPagesIdQueryKey,
  getGetWorkspacesWorkspaceIdPagesArchivedQueryKey,
  getGetWorkspacesWorkspaceIdPagesQueryKey,
} from '@/api/generated/endpoints/pages/pages'
import { getGetWorkspacesQueryKey } from '@/api/generated/endpoints/workspaces/workspaces'
import type {
  GetWorkspacesWorkspaceIdPagesArchived200Item as ArchivedPage,
  GetPagesId200,
  GetWorkspaces200Item,
  GetWorkspacesWorkspaceIdMembers200Item as Member,
} from '@/api/generated/model'
import { API_URL, ApiError } from '@/api/http'
import { useCurrentUser } from '@/hooks/use-current-user'
import { type LiveChange, markLiveChange } from '@/hooks/use-live-changes'
import type { TreePage } from '@/hooks/use-page-tree'
import { isLeaving } from '@/lib/leaving-workspace'
import { pageIdFromPath } from '@/lib/routes'
import { upsert } from '@/lib/upsert'

/** O que o back-end manda (events.hub.ts): sempre o estado final. */
type WorkspaceEvent = { actorId: string } & (
  | { type: 'page.created'; page: TreePage }
  | { type: 'page.updated'; page: TreePage }
  | { type: 'pages.archived'; pageIds: string[] }
  | { type: 'pages.restored'; pages: TreePage[] }
  | { type: 'member.added'; member: Member }
  | { type: 'member.updated'; member: Member }
  | { type: 'member.removed'; userId: string }
  | { type: 'workspace.updated'; workspace: { id: string; name: string } }
)

const WS_URL = API_URL.replace(/^http/, 'ws')
const RETRY_MIN_MS = 1000
const RETRY_MAX_MS = 30_000

/**
 * O canal de eventos do workspace (`/workspaces/:id/events?ticket=`): o que
 * outras pessoas mudam na árvore, na lixeira, nos membros e no nome do
 * workspace aparece na hora (brief, T4 e T14), direto no cache do TanStack
 * Query (`setQueryData`), sem buscar de novo. Os eventos trazem o estado
 * final, então um evento repetido não estraga nada.
 *
 * - **Ticket de 60 s** a cada conexão (o navegador não manda cookies pelo
 *   WebSocket). Sem rede ou com o servidor fora, tenta de novo com espera
 *   crescente, e na hora em que a rede volta.
 * - **Ao (re)conectar**, busca de novo a árvore, a lixeira e os membros: o
 *   que mudou enquanto o canal estava fechado não se perde.
 * - **Fechamentos:** 4401 (ticket vencido) pede outro; 4403 (removido do
 *   workspace) e 4404 (workspace excluído) param. Numa página aberta, quem
 *   avisa é o collab (o cartão "Edição interrompida"); fora dela, a lista de
 *   workspaces é buscada de novo e a tela cai no "não encontrado".
 * - **Quem mudou:** o que outra pessoa fez fica destacado por alguns
 *   segundos na cor dela (`markLiveChange`).
 */
export function useWorkspaceEvents(workspaceId: string) {
  const queryClient = useQueryClient()
  const { user } = useCurrentUser()
  const pathname = usePathname()

  const treeKey = getGetWorkspacesWorkspaceIdPagesQueryKey(workspaceId)
  const archivedKey =
    getGetWorkspacesWorkspaceIdPagesArchivedQueryKey(workspaceId)
  const membersKey = getGetWorkspacesWorkspaceIdMembersQueryKey(workspaceId)
  const workspacesKey = getGetWorkspacesQueryKey()

  // O nome de quem mudou: da lista de membros (buscada se ainda não veio)
  const actorName = async (actorId: string) => {
    const members =
      queryClient.getQueryData<Member[]>(membersKey) ??
      (await queryClient
        .fetchQuery({
          queryKey: membersKey,
          queryFn: () => getWorkspacesWorkspaceIdMembers(workspaceId),
        })
        .catch(() => []))
    return members.find((member) => member.userId === actorId)?.name
  }

  const mark = async (
    key: string,
    actorId: string,
    kind: LiveChange['kind'],
  ) => {
    // O que a própria pessoa fez não se destaca
    if (actorId === user?.id) return
    const name = await actorName(actorId)
    if (name) markLiveChange(key, { actorId, actorName: name, kind })
  }

  const refreshPages = (pageIds: string[]) => {
    // A faixa "na lixeira" da página aberta acompanha (também para leitores,
    // que o collab não derruba)
    for (const id of pageIds) {
      queryClient.invalidateQueries({ queryKey: getGetPagesIdQueryKey(id) })
    }
  }

  const handle = useEffectEvent((event: WorkspaceEvent) => {
    switch (event.type) {
      case 'page.created':
      case 'page.updated': {
        const { page } = event
        queryClient.setQueryData<TreePage[]>(treeKey, (pages) =>
          upsert(pages, page, (value) => value.id),
        )
        queryClient.setQueryData<GetPagesId200>(
          getGetPagesIdQueryKey(page.id),
          (current) => current && { ...current, ...page },
        )
        mark(
          `page:${page.id}`,
          event.actorId,
          event.type === 'page.created' ? 'created' : 'updated',
        )
        return
      }
      case 'pages.archived': {
        const ids = new Set(event.pageIds)
        queryClient.setQueryData<TreePage[]>(treeKey, (pages) =>
          pages?.filter((page) => !ids.has(page.id)),
        )
        queryClient.invalidateQueries({ queryKey: archivedKey })
        refreshPages(event.pageIds)
        return
      }
      case 'pages.restored': {
        const ids = new Set(event.pages.map((page) => page.id))
        queryClient.setQueryData<TreePage[]>(treeKey, (pages) =>
          event.pages.reduce(
            (list, page) => upsert(list, page, (value) => value.id),
            pages,
          ),
        )
        queryClient.setQueryData<ArchivedPage[]>(archivedKey, (pages) =>
          pages?.filter((page) => !ids.has(page.id)),
        )
        refreshPages([...ids])
        for (const page of event.pages) {
          mark(`page:${page.id}`, event.actorId, 'restored')
        }
        return
      }
      case 'member.added':
      case 'member.updated': {
        const { member } = event
        queryClient.setQueryData<Member[]>(membersKey, (members) =>
          upsert(members, member, (value) => value.userId),
        )
        // O próprio papel mudou: o que a pessoa pode fazer muda junto
        if (member.userId === user?.id) {
          queryClient.setQueryData<GetWorkspaces200Item[]>(
            workspacesKey,
            (list) =>
              list?.map((item) =>
                item.id === workspaceId ? { ...item, role: member.role } : item,
              ),
          )
        }
        mark(
          `member:${member.userId}`,
          event.actorId,
          event.type === 'member.added' ? 'added' : 'role',
        )
        return
      }
      case 'member.removed':
        queryClient.setQueryData<Member[]>(membersKey, (members) =>
          members?.filter((member) => member.userId !== event.userId),
        )
        return
      case 'workspace.updated':
        queryClient.setQueryData<GetWorkspaces200Item[]>(
          workspacesKey,
          (list) =>
            list?.map((item) =>
              item.id === event.workspace.id
                ? { ...item, name: event.workspace.name }
                : item,
            ),
        )
        return
    }
  })

  // Saiu do workspace ou ele foi excluído
  const lost = useEffectEvent(() => {
    if (pageIdFromPath(pathname)) return // o collab mostra o cartão
    // A própria pessoa está saindo ou excluindo: ela mesma navega
    if (isLeaving(workspaceId)) return
    queryClient.invalidateQueries({ queryKey: workspacesKey })
  })

  // (Re)conectou: o que mudou com o canal fechado é buscado de novo
  const resync = useEffectEvent(() => {
    for (const queryKey of [treeKey, archivedKey, membersKey]) {
      queryClient.invalidateQueries({ queryKey })
    }
  })

  // WebSocket, timers e a rede são coisas de fora do React: efeito
  useEffect(() => {
    let socket: WebSocket | null = null
    let disposed = false
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let retryMs = RETRY_MIN_MS

    const schedule = () => {
      retryTimer = setTimeout(connect, retryMs)
      retryMs = Math.min(retryMs * 2, RETRY_MAX_MS)
    }

    const connect = async () => {
      if (disposed || socket) return
      let ticket: string
      try {
        ;({ ticket } = await postWorkspacesWorkspaceIdEventsTicket(workspaceId))
      } catch (error) {
        if (disposed) return
        if (error instanceof ApiError && error.status === 404) return lost()
        // Sessão vencida (401) já leva ao login pelo mutator
        if (error instanceof ApiError && error.status === 401) return
        return schedule()
      }
      if (disposed) return

      const ws = new WebSocket(
        `${WS_URL}/workspaces/${workspaceId}/events?ticket=${encodeURIComponent(ticket)}`,
      )
      socket = ws
      ws.onopen = () => {
        retryMs = RETRY_MIN_MS
        resync()
      }
      ws.onmessage = (message) => {
        try {
          handle(JSON.parse(message.data) as WorkspaceEvent)
        } catch {
          // Mensagem que não é um evento conhecido: ignora
        }
      }
      ws.onclose = ({ code }) => {
        socket = null
        if (disposed) return
        if (code === 4403 || code === 4404) return lost()
        if (code === 4401) return connect()
        schedule()
      }
    }

    // A rede voltou: se estava esperando para tentar de novo, tenta já
    const onOnline = () => {
      if (socket) return
      clearTimeout(retryTimer)
      retryMs = RETRY_MIN_MS
      connect()
    }
    window.addEventListener('online', onOnline)
    connect()

    return () => {
      disposed = true
      clearTimeout(retryTimer)
      window.removeEventListener('online', onOnline)
      if (!socket) return
      // Fechar ainda conectando gera aviso no console: fecha ao abrir
      if (socket.readyState === WebSocket.CONNECTING) {
        const pending = socket
        pending.onopen = () => pending.close(1000, 'leaving')
        pending.onmessage = null
      } else {
        socket.close(1000, 'leaving')
      }
    }
  }, [workspaceId])
}
