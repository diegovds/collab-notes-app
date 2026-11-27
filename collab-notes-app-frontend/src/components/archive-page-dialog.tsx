'use client'

import { ConfirmDialog, ConfirmText } from '@/components/ui/confirm-dialog'
import type { ArchivePage } from '@/hooks/use-archive-page'
import { nameList } from '@/lib/name-list'

/**
 * Confirmação de arquivar (T8, handoff 2i): o título, quantas subpáginas vão
 * junto (e quais) e que dá para restaurar pela Lixeira.
 */
export function ArchivePageDialog({ archive }: { archive: ArchivePage }) {
  const { target, subpages } = archive
  const count = subpages.length

  return (
    <ConfirmDialog
      open={target !== null}
      title={`Arquivar “${target?.title}”?`}
      confirmLabel="Arquivar"
      pending={archive.pending}
      onConfirm={archive.confirm}
      onCancel={archive.cancel}
    >
      {count > 0 && (
        <ConfirmText>
          {count === 1 ? 'A ' : 'As '}
          <strong className="font-semibold">
            {count === 1 ? '1 subpágina' : `${count} subpáginas`}
          </strong>{' '}
          {count === 1 ? 'vai' : 'vão'} junto:{' '}
          {nameList(subpages.map((page) => page.title))}.
        </ConfirmText>
      )}
      <ConfirmText muted>
        {count > 0
          ? 'Você pode restaurar tudo depois, pela Lixeira.'
          : 'Você pode restaurar depois, pela Lixeira.'}
      </ConfirmText>
    </ConfirmDialog>
  )
}
