import { useMemo } from 'react'
import { useGetWorkspacesWorkspaceIdPagesArchived } from '@/api/generated/endpoints/pages/pages'
import { groupTrash } from '../trash-items'

/** Os itens da Lixeira (T9), das arquivadas mais recentes para as antigas. */
export function useTrash(workspaceId: string) {
  const { data: pages } = useGetWorkspacesWorkspaceIdPagesArchived(workspaceId)
  const items = useMemo(() => pages && groupTrash(pages), [pages])
  return { items }
}
