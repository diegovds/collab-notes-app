import { useGetWorkspacesWorkspaceIdMembers } from '@/api/generated/endpoints/members/members'
import { useCurrentUser } from '@/hooks/use-current-user'

/**
 * A lista de Membros (T14), na ordem de entrada, com quem está vendo e
 * quantos owners há (a regra do último owner depende disso).
 */
export function useMembers(workspaceId: string) {
  const { data: members } = useGetWorkspacesWorkspaceIdMembers(workspaceId)
  const { user } = useCurrentUser()

  return {
    members,
    meId: user?.id,
    ownerCount:
      members?.filter((member) => member.role === 'owner').length ?? 0,
  }
}
