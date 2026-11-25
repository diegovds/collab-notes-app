import { useGetWorkspacesWorkspaceIdMembers } from '@/api/generated/endpoints/members/members'
import type { GetWorkspacesWorkspaceIdMembers200Item } from '@/api/generated/model'
import type { Role } from '@/components/role-label'

export type MembersSummary = {
  /** Os primeiros membros, que aparecem como avatares */
  shown: GetWorkspacesWorkspaceIdMembers200Item[]
  /** Quantos não couberam ("+2") */
  hidden: number
  /** "6 membros · 2 owners, 2 editores, 2 leitores" */
  text: string
}

const SHOWN = 4

const ROLE_COUNT: Record<Role, [one: string, many: string]> = {
  owner: ['owner', 'owners'],
  editor: ['editor', 'editores'],
  viewer: ['leitor', 'leitores'],
}

const count = (n: number, [one, many]: [string, string]) =>
  `${n} ${n === 1 ? one : many}`

/** O resumo de quem são os membros, no Início do workspace (T5). */
export function useMembersSummary(workspaceId: string) {
  const { data: members } = useGetWorkspacesWorkspaceIdMembers(workspaceId)
  return { summary: members && summarize(members) }
}

function summarize(
  members: GetWorkspacesWorkspaceIdMembers200Item[],
): MembersSummary {
  // Papéis com zero pessoas ficam de fora ("1 membro · 1 owner")
  const roles = (Object.keys(ROLE_COUNT) as Role[])
    .map(
      (role) => [role, members.filter((m) => m.role === role).length] as const,
    )
    .filter(([, n]) => n > 0)
    .map(([role, n]) => count(n, ROLE_COUNT[role]))

  return {
    shown: members.slice(0, SHOWN),
    hidden: Math.max(0, members.length - SHOWN),
    text: `${count(members.length, ['membro', 'membros'])} · ${roles.join(', ')}`,
  }
}
