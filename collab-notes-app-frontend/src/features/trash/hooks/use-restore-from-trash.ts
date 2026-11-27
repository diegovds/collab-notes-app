import { useRouter } from 'next/navigation'
import { useRestorePage } from '@/hooks/use-restore-page'
import { toast } from '@/hooks/use-toast'
import { pagePath } from '@/lib/routes'
import type { TrashItem } from '../trash-items'

function restoredMessage({ page, together, parentInTrash }: TrashItem) {
  // Handoff 2m: a confirmação repete onde a página ficou
  if (parentInTrash)
    return `“${page.title}” foi restaurada na raiz do workspace`
  if (together.length === 0) return `“${page.title}” foi restaurada`
  const count =
    together.length === 1 ? '1 subpágina' : `${together.length} subpáginas`
  return `“${page.title}” e ${count} foram restauradas`
}

/**
 * Restaurar pela Lixeira (T9; editor e owner): a página volta com as
 * subpáginas arquivadas junto, e o toast diz onde ela ficou, com Abrir.
 */
export function useRestoreFromTrash(workspaceId: string) {
  const restore = useRestorePage(workspaceId)
  const router = useRouter()

  return {
    restore: (item: TrashItem) =>
      restore.mutate(item.page.id, {
        onSuccess: (page) =>
          toast.success(restoredMessage(item), {
            action: {
              label: 'Abrir',
              onClick: () => router.push(pagePath(workspaceId, page.id)),
            },
          }),
      }),
    /** A página sendo restaurada agora (null: nenhuma) */
    restoringId: restore.isPending ? restore.variables : null,
  }
}
