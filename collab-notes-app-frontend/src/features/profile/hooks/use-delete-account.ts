import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import {
  getGetWorkspacesWorkspaceIdMembersQueryKey,
  getGetWorkspacesWorkspaceIdMembersQueryOptions,
} from '@/api/generated/endpoints/members/members'
import {
  deleteUsers,
  getGetUsersDeletionCheckQueryKey,
  getUsersDeletionCheck,
} from '@/api/generated/endpoints/users/users'
import {
  getGetWorkspacesQueryKey,
  useGetWorkspaces,
} from '@/api/generated/endpoints/workspaces/workspaces'
import type {
  GetUsersDeletionCheck200,
  GetWorkspacesWorkspaceIdMembers200Item as Member,
} from '@/api/generated/model'
import { ApiError } from '@/api/http'
import { useCurrentUser } from '@/hooks/use-current-user'
import { useEndSession } from '@/hooks/use-sign-out'
import { toast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/error-message'
import { DELETE_WORD } from '../schemas'

type Check = GetUsersDeletionCheck200

/** Um workspace em que a pessoa é a única owner e há outros membros. */
export type ChooseOwner = {
  workspaceId: string
  name: string
  /** Os candidatos, com o papel de hoje (quando a lista de membros chega) */
  candidates: { userId: string; name: string; role?: Member['role'] }[]
  memberCount: number
  /** Mudou desde a última vez (depois de um erro de concorrência, 4i/4j) */
  updated: boolean
}

/** Um workspace em que há outro owner: ela só sai. */
export type JustLeave = { workspaceId: string; name: string; owners: string[] }

/**
 * Excluir a conta (T16; handoff 4g–4j). Um workspace nunca fica sem owner:
 * - só ela no workspace: é excluído junto (`deletedWithAccount`);
 * - única owner com outros membros: ela escolhe quem vira owner;
 * - há outro owner: ela só sai.
 * O back-end diz os dois primeiros (`GET /users/deletion-check`); o terceiro
 * e os detalhes (papéis, quantos membros, quem mais é owner) vêm da lista
 * de workspaces e dos membros de cada um.
 *
 * Feitas as escolhas e digitado EXCLUIR, `DELETE /users` com as trocas. Se
 * algo mudou enquanto ela decidia (409/400), a mensagem do back-end aparece
 * numa faixa, a lista é buscada de novo e o que mudou ganha "Atualizado".
 * Deu certo: a sessão acaba aqui (o back-end apagou os cookies), os dados
 * offline saem, e o login confirma que a conta foi excluída.
 */
export function useDeleteAccount() {
  const queryClient = useQueryClient()
  const endSession = useEndSession()
  const { user } = useCurrentUser()
  const { data: workspaces } = useGetWorkspaces()

  // Sempre a situação de agora: a tela é o momento de decidir
  const check = useQuery({
    queryKey: getGetUsersDeletionCheckQueryKey(),
    queryFn: () => getUsersDeletionCheck(),
    staleTime: 0,
  })

  const owned = workspaces?.filter((item) => item.role === 'owner') ?? []
  const members = useQueries({
    queries: owned.map((item) => ({
      ...getGetWorkspacesWorkspaceIdMembersQueryOptions(item.id),
      staleTime: 0,
    })),
  })
  const membersOf = (workspaceId: string) =>
    members[owned.findIndex((item) => item.id === workspaceId)]?.data

  const [picks, setPicks] = useState<Record<string, string>>({})
  const [conflict, setConflict] = useState<string | null>(null)
  const [updated, setUpdated] = useState<ReadonlySet<string>>(new Set())
  // A lista de antes do erro, para saber o que mudou
  const before = useRef<Check | null>(null)

  const form = useForm<{ confirmation: string }>({
    defaultValues: { confirmation: '' },
  })

  const data = check.data
  const choose: ChooseOwner[] =
    data?.needsNewOwner.map((item) => {
      const list = membersOf(item.workspaceId)
      return {
        workspaceId: item.workspaceId,
        name: item.name,
        candidates: item.candidates.map((candidate) => ({
          userId: candidate.userId,
          name: candidate.name,
          role: list?.find((member) => member.userId === candidate.userId)
            ?.role,
        })),
        memberCount: item.candidates.length + 1,
        updated: updated.has(item.workspaceId),
      }
    }) ?? []

  const decided = new Set([
    ...(data?.deletedWithAccount.map((item) => item.workspaceId) ?? []),
    ...(data?.needsNewOwner.map((item) => item.workspaceId) ?? []),
  ])
  const justLeave: JustLeave[] = data
    ? owned
        .filter((item) => !decided.has(item.id))
        .map((item) => ({
          workspaceId: item.id,
          name: item.name,
          owners:
            membersOf(item.id)
              ?.filter((m) => m.role === 'owner' && m.userId !== user?.id)
              .map((m) => m.name) ?? [],
        }))
    : []

  const missing = choose.find((item) => !picks[item.workspaceId])
  const typed = form.watch('confirmation') === DELETE_WORD

  const remove = useMutation({
    mutationFn: () =>
      deleteUsers({
        transfers: choose.map((item) => ({
          workspaceId: item.workspaceId,
          newOwnerId: picks[item.workspaceId],
        })),
      }),
    onSuccess: () =>
      endSession('/sign-in?reason=deleted', { clearOffline: true }),
    onError: async (error) => {
      if (
        !(error instanceof ApiError) ||
        (error.status !== 409 && error.status !== 400)
      ) {
        toast.error(errorMessage(error))
        return
      }
      // Alguém entrou, saiu ou mudou de papel enquanto ela decidia
      setConflict(error.message)
      before.current = data ?? null
      // Tudo o que a tela mostra pode ter mudado: papéis dos candidatos,
      // quem mais é owner e a própria lista de workspaces
      queryClient.invalidateQueries({ queryKey: getGetWorkspacesQueryKey() })
      for (const item of owned) {
        queryClient.invalidateQueries({
          queryKey: getGetWorkspacesWorkspaceIdMembersQueryKey(item.id),
        })
      }
      const fresh = (await check.refetch()).data
      if (!fresh) return
      const old = before.current
      const changed = new Set<string>()
      const nextPicks: Record<string, string> = {}
      for (const item of fresh.needsNewOwner) {
        const previous = old?.needsNewOwner.find(
          (o) => o.workspaceId === item.workspaceId,
        )
        const pick = picks[item.workspaceId]
        const pickGone =
          !!pick && !item.candidates.some((c) => c.userId === pick)
        if (pick && !pickGone) nextPicks[item.workspaceId] = pick
        // Novo na lista, a escolhida saiu ou os candidatos mudaram
        if (
          !previous ||
          pickGone ||
          previous.candidates.length !== item.candidates.length
        ) {
          changed.add(item.workspaceId)
        }
      }
      setPicks(nextPicks)
      setUpdated(changed)
    },
  })

  return {
    /** undefined enquanto a checagem carrega */
    check: data,
    deletedWithAccount: data?.deletedWithAccount ?? [],
    choose,
    justLeave,
    picks,
    pick: (workspaceId: string, userId: string) =>
      setPicks((current) => ({ ...current, [workspaceId]: userId })),
    /** A mensagem do back-end do último erro de concorrência (4i, 4j) */
    conflict,
    register: form.register,
    /** O que ainda falta (para o motivo ao lado do botão) */
    blocker: missing ? `Escolha um novo owner para ${missing.name}` : null,
    ready: !missing && typed,
    confirm: () => {
      if (missing || !typed) return
      remove.mutate()
    },
    pending: remove.isPending || remove.isSuccess,
  }
}
