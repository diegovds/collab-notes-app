import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useGetWorkspacesWorkspaceIdMembers } from '@/api/generated/endpoints/members/members'
import {
  deleteShareLinksId,
  getGetPagesIdShareLinksQueryKey,
  getPagesIdShareLinks,
  postPagesIdShareLinks,
} from '@/api/generated/endpoints/share-links/share-links'
import { useCurrentUser } from '@/hooks/use-current-user'
import { toast } from '@/hooks/use-toast'
import { errorMessage } from '@/lib/error-message'
import { type ShareLinkValues, shareLinkSchema } from '../schemas'
import { isActive, type ShareLink } from '../share-format'

/** O link recém-criado: o único momento em que o token existe aqui. */
export type CreatedLink = Pick<ShareLink, 'role' | 'expiresAt'> & {
  url: string
}

/**
 * Compartilhar a página por link (T11; editor e owner):
 * - os links ativos (a API devolve também os vencidos, que saem daqui), com
 *   o nome de quem criou;
 * - o formulário do link novo (React Hook Form): papel e validade;
 * - o link criado fica só na memória, para copiar agora (ele não volta);
 * - revogar (com a confirmação, que avisa do corte na hora).
 */
export function useShareLinks(workspaceId: string, pageId: string) {
  const queryClient = useQueryClient()
  const key = getGetPagesIdShareLinksQueryKey(pageId)
  const { user } = useCurrentUser()
  const { data: members } = useGetWorkspacesWorkspaceIdMembers(workspaceId)
  const [created, setCreated] = useState<CreatedLink | null>(null)
  const [revoking, setRevoking] = useState<ShareLink | null>(null)

  const { data: links } = useQuery({
    queryKey: key,
    queryFn: () => getPagesIdShareLinks(pageId),
    // Outra pessoa pode ter criado ou revogado: busca de novo a cada abertura
    staleTime: 0,
  })

  const form = useForm<ShareLinkValues>({
    resolver: zodResolver(shareLinkSchema),
    mode: 'onSubmit',
    defaultValues: { role: 'viewer', expiry: 'never', expiresAt: '' },
  })

  const create = useMutation({
    mutationFn: (values: ShareLinkValues) =>
      postPagesIdShareLinks(pageId, {
        role: values.role,
        expiresAt:
          values.expiry === 'date'
            ? new Date(values.expiresAt).toISOString()
            : null,
      }),
  })

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const { token, ...link } = await create.mutateAsync(values)
      queryClient.setQueryData<ShareLink[]>(key, (list) =>
        list ? [link, ...list.filter((item) => item.id !== link.id)] : list,
      )
      setCreated({
        role: link.role,
        expiresAt: link.expiresAt,
        url: new URL(`/share/${token}`, window.location.origin).href,
      })
      form.reset()
    } catch (error) {
      // A data venceu entre escolher e enviar: o back-end diz o mesmo
      form.setError('expiresAt', { message: errorMessage(error) })
    }
  })

  const revoke = useMutation({
    mutationFn: (link: ShareLink) => deleteShareLinksId(link.id),
    onSuccess: (_result, link) => {
      queryClient.setQueryData<ShareLink[]>(key, (list) =>
        list?.filter((item) => item.id !== link.id),
      )
      setRevoking(null)
      toast.success('Link revogado')
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const creatorName = (link: ShareLink) =>
    link.createdBy === user?.id
      ? 'você'
      : members?.find((member) => member.userId === link.createdBy)?.name

  return {
    /** undefined enquanto carrega */
    links: links?.filter((link) => isActive(link)),
    creatorName,
    form: {
      register: form.register,
      setValue: form.setValue,
      role: form.watch('role'),
      expiry: form.watch('expiry'),
      expiresAt: form.watch('expiresAt'),
      // O calendário (DateTimePicker) não é um campo nativo: grava pelo form
      setExpiresAt: (value: string) =>
        form.setValue('expiresAt', value, {
          shouldValidate: form.formState.isSubmitted,
        }),
      error: form.formState.errors.expiresAt?.message,
      onSubmit,
      isSubmitting: form.formState.isSubmitting,
    },
    created,
    revoking,
    askRevoke: setRevoking,
    cancelRevoke: () => setRevoking(null),
    confirmRevoke: () => {
      if (revoking) revoke.mutate(revoking)
    },
    revokePending: revoke.isPending,
  }
}

export type ShareLinks = ReturnType<typeof useShareLinks>
