import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getGetWorkspacesWorkspaceIdMembersQueryKey,
  patchWorkspacesWorkspaceIdMembersUserId,
} from '@/api/generated/endpoints/members/members'
import { getGetWorkspacesQueryKey } from '@/api/generated/endpoints/workspaces/workspaces'
import type { Role } from '@/components/role-label'
import { toast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/error-message'
import type { Member } from '../member-rules'

type Variables = { userId: string; role: Role }

/**
 * Muda o papel de um membro (só owner). A lista muda na hora (otimista); se
 * a API recusar (ex.: o último owner), volta ao que era e avisa.
 * Mudar o próprio papel muda o que a pessoa pode fazer no workspace todo:
 * a lista de workspaces (de onde vem o papel) é buscada de novo.
 */
export function useChangeMemberRole(workspaceId: string, meId?: string) {
  const queryClient = useQueryClient()
  const key = getGetWorkspacesWorkspaceIdMembersQueryKey(workspaceId)

  const apply = (userId: string, change: Partial<Member>) =>
    queryClient.setQueryData<Member[]>(key, (members) =>
      members?.map((member) =>
        member.userId === userId ? { ...member, ...change } : member,
      ),
    )

  return useMutation({
    mutationFn: ({ userId, role }: Variables) =>
      patchWorkspacesWorkspaceIdMembersUserId(workspaceId, userId, { role }),
    onMutate: async ({ userId, role }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<Member[]>(key)
      apply(userId, { role })
      return { previous }
    },
    onError: (error, _variables, context) => {
      queryClient.setQueryData(key, context?.previous)
      toast.error(errorMessage(error))
    },
    onSuccess: (member) => {
      apply(member.userId, member)
      if (member.userId === meId) {
        queryClient.invalidateQueries({ queryKey: getGetWorkspacesQueryKey() })
      }
    },
  })
}
