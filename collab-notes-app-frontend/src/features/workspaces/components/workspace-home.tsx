'use client'

import { useRouter } from 'next/navigation'
import type { ReactNode } from 'react'
import { AreaHeader } from '@/components/layout/area-header'
import { Skeleton } from '@/components/ui/skeleton'
import { useCurrentWorkspace } from '@/hooks/use-current-workspace'
import { usePageTree } from '@/hooks/use-page-tree'
import { pagePath } from '@/lib/routes'
import { useCreatePage } from '../hooks/use-create-page'
import { useMembersSummary } from '../hooks/use-members-summary'
import { HomeHeader } from './home-header'
import { HomePages } from './home-pages'
import { MembersSummary } from './members-summary'

/**
 * T5: Início do workspace, quando nenhuma página está aberta (handoff 2f,
 * 2g e 2h). O nome do workspace e o papel, as páginas de primeiro nível e o
 * resumo dos membros.
 */
export function WorkspaceHome() {
  const { workspaceId, workspace, canEdit } = useCurrentWorkspace()
  const { tree } = usePageTree(workspaceId)
  const { summary } = useMembersSummary(workspaceId)
  const router = useRouter()
  // Criar pelo Início abre a página nova (T6)
  const createPage = useCreatePage(workspaceId, {
    onCreated: (page) => router.push(pagePath(workspaceId, page.id)),
  })
  const onCreatePage = () => createPage.mutate(null)

  return (
    <HomeFrame workspaceName={workspace?.name}>
      <HomeHeader
        workspace={workspace}
        canEdit={canEdit}
        onCreatePage={onCreatePage}
        creating={createPage.isPending}
      />
      <HomePages
        workspaceId={workspaceId}
        tree={tree}
        canEdit={workspace ? canEdit : undefined}
        onCreatePage={onCreatePage}
        creating={createPage.isPending}
      />
      <MembersSummary workspaceId={workspaceId} summary={summary} />
    </HomeFrame>
  )
}

/**
 * O mesmo Início antes de ler a URL (casca estática da pré-renderização),
 * com skeletons onde entra o dado.
 */
export function WorkspaceHomeSkeleton() {
  return (
    <HomeFrame>
      <HomeHeader canEdit={false} onCreatePage={() => {}} creating={false} />
      <HomePages onCreatePage={() => {}} creating={false} />
      <MembersSummary />
    </HomeFrame>
  )
}

function HomeFrame({
  workspaceName,
  children,
}: {
  workspaceName?: string
  children: ReactNode
}) {
  return (
    <>
      <AreaHeader
        prefix={workspaceName ?? <Skeleton width="12ch" />}
        title="Início"
      />
      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto box-content flex max-w-[860px] flex-col gap-10 px-5 pt-7 pb-10 md:px-12 md:py-14">
          {children}
        </div>
      </div>
    </>
  )
}
