'use client'

import { patchPagesIdBodyTitleMax } from '@/api/generated/zod/pages/pages.zod'
import type { TreePage } from '../hooks/use-page-tree'
import { useRenamePageForm } from '../hooks/use-rename-page-form'

type RenamePageFieldProps = {
  page: TreePage
  onDone: () => void
}

/**
 * O título de uma linha da árvore virando campo, para renomear ali mesmo.
 * Abre com o texto selecionado; Enter ou sair do campo salva, Esc cancela.
 */
export function RenamePageField({ page, onDone }: RenamePageFieldProps) {
  const { register, error, onSubmit, onKeyDown } = useRenamePageForm({
    page,
    onDone,
  })
  const { onBlur, ...field } = register('title')

  return (
    <form noValidate onSubmit={onSubmit} className="flex min-w-0 flex-1">
      <input
        {...field}
        aria-label={`Novo título de ${page.title}`}
        aria-invalid={error ? true : undefined}
        title={error}
        maxLength={patchPagesIdBodyTitleMax}
        autoComplete="off"
        enterKeyHint="done"
        onKeyDown={onKeyDown}
        onBlur={(event) => {
          onBlur(event)
          onSubmit()
        }}
        className={`bg-surface text-fg h-6.5 min-w-0 flex-1 rounded-[5px] border px-1.5 outline-none md:h-6 ${error ? 'border-danger' : 'border-accent'}`}
      />
    </form>
  )
}
