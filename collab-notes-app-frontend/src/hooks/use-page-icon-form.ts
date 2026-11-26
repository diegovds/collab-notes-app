import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { type PageIconValues, pageIconSchema } from '@/lib/page-schemas'
import type { TreePage } from './use-page-tree'
import { useUpdatePage } from './use-update-page'

type Options = {
  page: TreePage
  /** Depois de escolher (fecha o seletor) */
  onDone: () => void
}

/**
 * Trocar o ícone de uma página: um emoji da grade (`choose`) ou um colado no
 * campo "Outro emoji" (formulário, validado pelo schema). O ícone novo
 * aparece na hora (atualização otimista).
 */
export function usePageIconForm({ page, onDone }: Options) {
  const updatePage = useUpdatePage(page.workspaceId)

  const form = useForm<PageIconValues>({
    resolver: zodResolver(pageIconSchema),
    mode: 'onSubmit',
    defaultValues: { icon: '' },
  })

  const choose = (icon: string) => {
    if (icon !== page.icon) {
      updatePage.mutate({ pageId: page.id, data: { icon } })
    }
    onDone()
  }

  return {
    register: form.register,
    error: form.formState.errors.icon?.message,
    onSubmit: form.handleSubmit(({ icon }) => choose(icon)),
    choose,
  }
}
