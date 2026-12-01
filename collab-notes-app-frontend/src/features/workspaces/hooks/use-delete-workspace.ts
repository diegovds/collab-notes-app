import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import {
  deleteWorkspacesId,
  getGetWorkspacesQueryKey,
} from '@/api/generated/endpoints/workspaces/workspaces'
import type { GetWorkspaces200Item } from '@/api/generated/model'
import { toast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/error-message'
import { workspaceHome } from '@/lib/last-workspace'
import { markLeaving, unmarkLeaving } from '@/lib/leaving-workspace'

/**
 * Excluir o workspace (T15, só owner): definitivo, leva páginas, versões e
 * links, e desconecta quem estiver com páginas abertas (o back-end fecha o
 * collab e o canal de eventos com 4404). A confirmação é forte: o botão só
 * libera com o nome do workspace digitado (React Hook Form).
 *
 * Depois, vai para outro workspace da pessoa ou para a boas-vindas (o mesmo
 * destino de sair do workspace). A navegação vem antes de mexer na lista em
 * cache: tirar o workspace dela com a tela ainda aberta faria a barra
 * lateral cair no "não encontrado".
 */
export function useDeleteWorkspace(workspace: { id: string; name: string }) {
  const queryClient = useQueryClient()
  const router = useRouter()
  const [confirming, setConfirming] = useState(false)
  const form = useForm<{ confirmation: string }>({
    defaultValues: { confirmation: '' },
  })

  const remove = useMutation({
    mutationFn: () => {
      markLeaving(workspace.id)
      return deleteWorkspacesId(workspace.id)
    },
    onSuccess: () => {
      const key = getGetWorkspacesQueryKey()
      const others = (
        queryClient.getQueryData<GetWorkspaces200Item[]>(key) ?? []
      ).filter((item) => item.id !== workspace.id)
      router.replace(workspaceHome(others))
      queryClient.invalidateQueries({ queryKey: key, refetchType: 'none' })
      toast.success(`“${workspace.name}” foi excluído`)
    },
    onError: (error) => {
      unmarkLeaving(workspace.id)
      toast.error(errorMessage(error))
    },
  })

  return {
    confirming,
    open: () => {
      form.reset({ confirmation: '' })
      setConfirming(true)
    },
    cancel: () => setConfirming(false),
    register: form.register,
    /** O nome digitado bate com o do workspace (exatamente) */
    matches: form.watch('confirmation') === workspace.name,
    confirm: () => remove.mutate(),
    pending: remove.isPending || remove.isSuccess,
  }
}
