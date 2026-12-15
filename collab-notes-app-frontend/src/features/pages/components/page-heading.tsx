'use client'

import type { GetPagesId200 } from '@/api/generated/model'
import { IconPicker } from '@/components/icon-picker'
import { PageIcon } from '@/components/page-icon'
import { ActionMenu, ActionMenuItem } from '@/components/ui/action-menu'
import { useAnchoredMenu } from '@/hooks/use-anchored-menu'
import { useUpdatePage } from '@/hooks/use-update-page'
import { usePageTitleForm } from '../hooks/use-page-title-form'

type PageHeadingProps = {
  page: GetPagesId200
  /** Editor e owner, com a página fora da lixeira */
  editable: boolean
}

const TITLE =
  'm-0 w-full text-[30px] leading-[1.15] font-semibold tracking-[-0.02em] text-pretty break-words md:text-[40px]'

/**
 * O ícone (emoji de 48px) e o título (40/700) da página (T6). Quem edita
 * troca o ícone (a mesma grade da árvore) e escreve no título ali mesmo.
 */
export function PageHeading({ page, editable }: PageHeadingProps) {
  return (
    <div className="mb-5 flex flex-col md:mb-7">
      {editable ? (
        <IconButton page={page} />
      ) : (
        page.icon && (
          <span className="mb-2.5 text-[40px] leading-none md:mb-3.5 md:text-5xl">
            {page.icon}
          </span>
        )
      )}
      {editable ? (
        <TitleField page={page} />
      ) : (
        <h1 className={TITLE}>{page.title}</h1>
      )}
    </div>
  )
}

function IconButton({ page }: { page: GetPagesId200 }) {
  const menu = useAnchoredMenu()
  const updatePage = useUpdatePage(page.workspaceId)

  return (
    <>
      {page.icon ? (
        <button
          ref={menu.triggerRef}
          type="button"
          aria-label="Trocar ícone"
          aria-haspopup="menu"
          aria-expanded={menu.isOpen}
          onClick={menu.toggle}
          className="hover:bg-hover mb-1.5 -ml-1 w-fit cursor-pointer rounded-lg p-1 text-[40px] leading-none md:mb-2.5 md:text-5xl"
        >
          {page.icon}
        </button>
      ) : (
        // Sem ícone: um atalho discreto para pôr um
        <button
          ref={menu.triggerRef}
          type="button"
          aria-haspopup="menu"
          aria-expanded={menu.isOpen}
          onClick={menu.toggle}
          className="text-fg3 hover:bg-hover hover:text-fg2 mb-2 -ml-1.5 flex w-fit cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1 text-[13px]"
        >
          <PageIcon icon={null} />
          Adicionar ícone
        </button>
      )}
      <ActionMenu
        position={menu.position}
        menuRef={menu.menuRef}
        onClose={menu.close}
        title={`Ícone de ${page.title}`}
      >
        <IconPicker page={page} onDone={menu.close} />
        {page.icon && (
          <ActionMenuItem
            onClick={() => {
              menu.close()
              updatePage.mutate({ pageId: page.id, data: { icon: null } })
            }}
          >
            Remover ícone
          </ActionMenuItem>
        )}
      </ActionMenu>
    </>
  )
}

function TitleField({ page }: { page: GetPagesId200 }) {
  const { register, error, onSubmit, onKeyDown } = usePageTitleForm(page)
  const { onBlur, onChange, ref, ...field } = register('title')

  // O campo cresce com o texto (o título quebra linha como um h1)
  const fitHeight = (element: HTMLTextAreaElement | null) => {
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${element.scrollHeight}px`
  }

  return (
    <form noValidate onSubmit={onSubmit}>
      <h1 className="m-0">
        <textarea
          {...field}
          ref={(element) => {
            ref(element)
            fitHeight(element)
          }}
          rows={1}
          aria-label="Título da página"
          aria-invalid={error ? true : undefined}
          title={error}
          placeholder="Sem título"
          enterKeyHint="done"
          onKeyDown={onKeyDown}
          onChange={(event) => {
            onChange(event)
            fitHeight(event.currentTarget)
          }}
          onBlur={(event) => {
            onBlur(event)
            onSubmit()
          }}
          className={`${TITLE} text-fg placeholder:text-fg3 block resize-none overflow-hidden bg-transparent outline-none`}
        />
      </h1>
    </form>
  )
}
