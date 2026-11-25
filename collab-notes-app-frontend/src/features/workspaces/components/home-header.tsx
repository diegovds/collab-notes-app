import type { GetWorkspaces200Item } from '@/api/generated/model'
import { ROLE_LABELS } from '@/components/role-label'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

type HomeHeaderProps = {
  /** undefined enquanto carrega */
  workspace?: GetWorkspaces200Item
  canEdit: boolean
  onCreatePage: () => void
  creating: boolean
}

/** Topo do Início (T5): "WORKSPACE · OWNER", o nome e o Nova página. */
export function HomeHeader({
  workspace,
  canEdit,
  onCreatePage,
  creating,
}: HomeHeaderProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-2.5">
        <span className="text-fg3 font-mono text-[10.5px] tracking-[.06em] uppercase">
          Workspace ·{' '}
          {workspace ? ROLE_LABELS[workspace.role] : <Skeleton width="6ch" />}
        </span>
        <h1 className="m-0 text-[30px] leading-[1.1] font-bold tracking-[-0.02em] break-words md:text-[40px]">
          {workspace?.name ?? <Skeleton width="9ch" height="0.9em" />}
        </h1>
      </div>
      {canEdit && (
        <Button onClick={onCreatePage} disabled={creating}>
          Nova página
        </Button>
      )}
    </div>
  )
}
