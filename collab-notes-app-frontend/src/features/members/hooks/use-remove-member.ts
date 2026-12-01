import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import {
  deleteWorkspacesWorkspaceIdMembersUserId,
  getGetWorkspacesWorkspaceIdMembersQueryKey,
} from '@/api/generated/endpoints/members/members'
import { getGetWorkspacesQueryKey } from '@/api/generated/endpoints/workspaces/workspaces'
import type { GetWorkspaces200Item } from '@/api/generated/model'
import { toast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/error-message'
import { workspaceHome } from '@/lib/last-workspace'
import { markLeaving, unmarkLeaving } from '@/lib/leaving-workspace'
import type { Member } from '../member-rules'

/**
 * Remove um membro (só owner). Remover a si mesmo é "Sair do workspace":
 * depois, a pessoa vai para outro workspace dela ou, sem nenhum, para a
 * boas-vindas (o mesmo destino de excluir um workspace, brief T14).
 */
export function useRemoveMember(workspaceId: string, meId?: string) {
  const queryClient = useQueryClient()
  const router = useRouter()
  const membersKey = getGetWorkspacesWorkspaceIdMembersQueryKey(workspaceId)
  const workspacesKey = getGetWorkspacesQueryKey()

  return useMutation({
    mutationFn: (member: Member) => {
      // Sair do workspace: o canal de eventos fecha antes da resposta
      if (member.userId === meId) markLeaving(workspaceId)
      return deleteWorkspacesWorkspaceIdMembersUserId(
        workspaceId,
        member.userId,
      )
    },
    onSuccess: (_result, member) => {
      if (member.userId !== meId) {
        queryClient.setQueryData<Member[]>(membersKey, (members) =>
          members?.filter((item) => item.userId !== member.userId),
        )
        toast.success(`${member.name} foi removido do workspace`)
        return
      }

      const workspaces =
        queryClient.getQueryData<GetWorkspaces200Item[]>(workspacesKey) ?? []
      const left = workspaces.find((item) => item.id === workspaceId)
      router.replace(
        workspaceHome(workspaces.filter((item) => item.id !== workspaceId)),
      )
      // A lista em cache ainda tem o workspace: marcada como velha, é buscada
      // de novo na próxima tela. Trocar agora faria esta tela (ainda aberta
      // até a navegação terminar) cair no "não encontrado".
      queryClient.invalidateQueries({
        queryKey: workspacesKey,
        refetchType: 'none',
      })
      toast.success(
        left ? `Você saiu de ${left.name}` : 'Você saiu do workspace',
      )
    },
    onError: (error) => {
      unmarkLeaving(workspaceId)
      toast.error(errorMessage(error))
    },
  })
}
