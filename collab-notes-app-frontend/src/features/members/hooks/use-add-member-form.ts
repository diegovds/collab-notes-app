import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import {
  getGetWorkspacesWorkspaceIdMembersQueryKey,
  postWorkspacesWorkspaceIdMembers,
} from '@/api/generated/endpoints/members/members'
import { ApiError } from '@/api/http'
import { ROLE_LABELS } from '@/components/role-label'
import { toast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/error-message'
import { upsert } from '@/lib/upsert'
import type { Member } from '../member-rules'
import { type AddMemberValues, addMemberSchema } from '../schemas'

// Handoff 3m: o 404 ganha a dica de criar conta primeiro
const NOT_FOUND_MESSAGE =
  'Usuário não encontrado. A pessoa precisa criar uma conta antes de ser adicionada.'

/**
 * Adicionar membro pelo email, com o papel (padrão Leitor). A pessoa entra
 * na hora: a linha nova vai para o fim da lista (a ordem é a de entrada).
 * Estado todo no React Hook Form; os erros da API ficam no campo de email.
 */
export function useAddMemberForm(workspaceId: string) {
  const queryClient = useQueryClient()
  const add = useMutation({
    mutationFn: (values: AddMemberValues) =>
      postWorkspacesWorkspaceIdMembers(workspaceId, values),
  })

  const form = useForm<AddMemberValues>({
    resolver: zodResolver(addMemberSchema),
    mode: 'onSubmit',
    defaultValues: { email: '', role: 'viewer' },
  })

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const member = await add.mutateAsync(values)
      queryClient.setQueryData<Member[]>(
        getGetWorkspacesWorkspaceIdMembersQueryKey(workspaceId),
        (members) => upsert(members, member, (item) => item.userId),
      )
      form.reset({ email: '', role: 'viewer' })
      toast.success(
        `${member.name} foi adicionado como ${ROLE_LABELS[member.role]}`,
      )
    } catch (error) {
      // 404: sem conta; 409: já é membro (a mensagem da API)
      const message =
        error instanceof ApiError && error.status === 404
          ? NOT_FOUND_MESSAGE
          : errorMessage(error)
      form.setError('email', { type: 'server', message }, { shouldFocus: true })
    }
  })

  // O papel não é um campo nativo (Select): lido e gravado pelo form
  const role = useWatch({ control: form.control, name: 'role' })

  return {
    register: form.register,
    role,
    setRole: (value: AddMemberValues['role']) => form.setValue('role', value),
    error: form.formState.errors.email?.message,
    onSubmit,
    isSubmitting: form.formState.isSubmitting,
  }
}
