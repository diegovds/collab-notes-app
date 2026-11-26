import { zodResolver } from '@hookform/resolvers/zod'
import { type KeyboardEvent, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import type { GetPagesId200 } from '@/api/generated/model'
import { useUpdatePage } from '@/hooks/use-update-page'
import {
  type PageTitleInput,
  type PageTitleValues,
  pageTitleSchema,
} from '@/lib/page-schemas'

/**
 * O título da página (T6), editado no próprio lugar (editor e owner): sair
 * do campo ou Enter salva, Esc desfaz o que foi digitado; vazio volta a
 * "Sem título" (até 255 caracteres). A árvore mostra o título novo na hora.
 *
 * Se o título mudar por fora (renomeado na árvore), o campo acompanha,
 * desde que a pessoa não esteja digitando nele.
 */
export function usePageTitleForm(page: GetPagesId200) {
  const updatePage = useUpdatePage(page.workspaceId)

  const form = useForm<PageTitleInput, unknown, PageTitleValues>({
    resolver: zodResolver(pageTitleSchema),
    mode: 'onSubmit',
    defaultValues: { title: page.title },
  })

  // Título novo vindo de fora: o campo acompanha (efeito: o formulário é
  // estado fora do React, e só se mexe nele se não está sendo editado)
  const { reset, formState } = form
  useEffect(() => {
    if (!formState.isDirty) reset({ title: page.title })
  }, [page.title, formState.isDirty, reset])

  const onSubmit = form.handleSubmit(({ title }) => {
    if (title !== page.title) {
      updatePage.mutate({ pageId: page.id, data: { title } })
    }
    reset({ title })
  })

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter') {
      // O título é uma linha só: Enter salva em vez de quebrar a linha
      event.preventDefault()
      event.currentTarget.blur()
    }
    if (event.key === 'Escape') {
      reset({ title: page.title })
      event.currentTarget.blur()
    }
  }

  return {
    register: form.register,
    error: form.formState.errors.title?.message,
    onSubmit,
    onKeyDown,
  }
}
