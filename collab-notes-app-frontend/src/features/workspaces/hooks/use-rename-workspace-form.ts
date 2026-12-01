import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import {
  getGetWorkspacesQueryKey,
  patchWorkspacesId,
} from '@/api/generated/endpoints/workspaces/workspaces'
import type { GetWorkspaces200Item } from '@/api/generated/model'
import { toast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/error-message'
import { type CreateWorkspaceValues, createWorkspaceSchema } from '../schemas'

/**
 * Renomear o workspace (T15, só owner; 1 a 120 caracteres). O nome novo vai
 * para a lista em cache (barra lateral e topo mudam na hora); os outros
 * membros recebem pelo canal de eventos. Se outro owner renomear enquanto a
 * tela está aberta, o campo acompanha, desde que a pessoa não esteja
 * editando nele.
 */
export function useRenameWorkspaceForm(workspace: {
  id: string
  name: string
}) {
  const queryClient = useQueryClient()
  const rename = useMutation({
    mutationFn: (name: string) => patchWorkspacesId(workspace.id, { name }),
  })

  const form = useForm<CreateWorkspaceValues>({
    resolver: zodResolver(createWorkspaceSchema),
    mode: 'onSubmit',
    defaultValues: { name: workspace.name },
  })

  // Nome novo vindo de fora: o campo acompanha (o formulário é estado fora
  // do React, e só se mexe nele se não está sendo editado)
  const { reset, formState } = form
  useEffect(() => {
    if (!formState.isDirty) reset({ name: workspace.name })
  }, [workspace.name, formState.isDirty, reset])

  const onSubmit = form.handleSubmit(async ({ name }) => {
    if (name === workspace.name) {
      reset({ name })
      return
    }
    try {
      const saved = await rename.mutateAsync(name)
      queryClient.setQueryData<GetWorkspaces200Item[]>(
        getGetWorkspacesQueryKey(),
        (list) =>
          list?.map((item) =>
            item.id === saved.id ? { ...item, name: saved.name } : item,
          ),
      )
      reset({ name: saved.name })
      toast.success('Nome do workspace salvo')
    } catch (error) {
      form.setError('name', { message: errorMessage(error) })
    }
  })

  return {
    register: form.register,
    error: form.formState.errors.name?.message,
    onSubmit,
    isSubmitting: form.formState.isSubmitting,
  }
}
