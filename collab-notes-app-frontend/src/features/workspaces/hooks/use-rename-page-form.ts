import { zodResolver } from '@hookform/resolvers/zod'
import { type KeyboardEvent, useEffect, useRef } from 'react'
import { useForm } from 'react-hook-form'
import type { TreePage } from '@/hooks/use-page-tree'
import { useUpdatePage } from '@/hooks/use-update-page'
import {
  type PageTitleInput,
  type PageTitleValues,
  pageTitleSchema,
} from '@/lib/page-schemas'

type Options = {
  page: TreePage
  /** Fecha o campo (salvando ou não) */
  onDone: () => void
}

/**
 * Renomear na própria linha da árvore: Enter ou sair do campo salva, Esc
 * cancela; vazio volta a "Sem título". O título novo aparece na hora (a
 * atualização é otimista), então o campo fecha sem esperar a API.
 */
export function useRenamePageForm({ page, onDone }: Options) {
  const updatePage = useUpdatePage(page.workspaceId)
  // Enter salva e fecha; o blur que vem depois não salva de novo
  const finished = useRef(false)

  const form = useForm<PageTitleInput, unknown, PageTitleValues>({
    resolver: zodResolver(pageTitleSchema),
    mode: 'onSubmit',
    defaultValues: { title: page.title },
  })

  // Abre pronto para digitar por cima: foco no campo, texto selecionado
  const { setFocus } = form
  useEffect(() => setFocus('title', { shouldSelect: true }), [setFocus])

  const finish = () => {
    finished.current = true
    onDone()
  }

  const onSubmit = form.handleSubmit(({ title }) => {
    if (finished.current) return
    if (title !== page.title) {
      updatePage.mutate({ pageId: page.id, data: { title } })
    }
    finish()
  })

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape') return
    // Esc também fecharia o menu ou a gaveta: este é só do campo
    event.stopPropagation()
    finish()
  }

  return {
    register: form.register,
    error: form.formState.errors.title?.message,
    onSubmit,
    onKeyDown,
  }
}
