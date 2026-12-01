'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import type { GetPagesId200 } from '@/api/generated/model'
import { RoleBadge } from '@/components/role-label'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { Skeleton } from '@/components/ui/skeleton'
import { copyText } from '@/hooks/use-copy-page-link'
import { membersPath } from '@/lib/routes'
import {
  type CreatedLink,
  type ShareLinks,
  useShareLinks,
} from '../hooks/use-share-links'
import {
  createdOn,
  expiryLabel,
  linkSummary,
  type ShareLink,
} from '../share-format'

type ShareDialogProps = {
  page: GetPagesId200
  onClose: () => void
}

/**
 * Compartilhar (T11; handoff 3h–3k, e 6i no celular, em tela cheia): o link
 * dá acesso só a esta página, para quem não é membro. Criar (papel e
 * validade), copiar o link recém-criado (ele aparece uma vez só) e revogar.
 * Montado só aberto: fechar descarta o link criado, que não volta.
 */
export function ShareDialog({ page, onClose }: ShareDialogProps) {
  const share = useShareLinks(page.workspaceId, page.id)
  const revoking = share.revoking

  return (
    <Modal
      open
      onClose={revoking ? share.cancelRevoke : onClose}
      title={revoking ? 'Revogar este link?' : `Compartilhar “${page.title}”`}
      width={560}
      fullScreenOnMobile
      header={(titleId) => (
        <>
          {/* Celular (6i): ✕ e o título no meio */}
          <div className="border-line flex h-13 shrink-0 items-center gap-1 border-b px-1 md:hidden">
            <button
              type="button"
              aria-label={revoking ? 'Voltar' : 'Fechar'}
              onClick={revoking ? share.cancelRevoke : onClose}
              className="text-fg2 grid size-11 cursor-pointer place-items-center text-xl"
            >
              {revoking ? '‹' : '✕'}
            </button>
            <span className="flex-1 text-center text-base font-semibold">
              {revoking ? 'Revogar link' : 'Compartilhar'}
            </span>
            <span aria-hidden="true" className="size-11" />
          </div>

          <div className="hidden items-start justify-between gap-3 md:flex">
            <div className="flex flex-col gap-1.5">
              <h2
                id={titleId}
                className="m-0 text-[19px] leading-[1.3] font-[650]"
              >
                {revoking
                  ? 'Revogar este link?'
                  : `Compartilhar “${page.title}”`}
              </h2>
              {!revoking && (
                <p className="text-fg2 m-0 text-[13.5px] leading-[1.55]">
                  O link dá acesso só a esta página, para quem não é membro.{' '}
                  <MembersHint workspaceId={page.workspaceId} />
                </p>
              )}
            </div>
            {!revoking && (
              <button
                type="button"
                title="Fechar"
                aria-label="Fechar"
                onClick={onClose}
                className="text-fg2 hover:bg-hover grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-lg leading-none"
              >
                ×
              </button>
            )}
          </div>
        </>
      )}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto p-4 md:contents">
        {revoking ? (
          <RevokeView share={share} link={revoking} />
        ) : (
          <>
            {share.created ? (
              <CreatedLinkCard link={share.created} />
            ) : (
              <NewLinkForm share={share} />
            )}
            <ActiveLinks share={share} />
            <p className="text-fg2 m-0 text-[13px] leading-normal md:hidden">
              <MembersHint workspaceId={page.workspaceId} />
            </p>
          </>
        )}
      </div>
    </Modal>
  )
}

function MembersHint({ workspaceId }: { workspaceId: string }) {
  return (
    <>
      Para dar acesso ao workspace inteiro, adicione a pessoa em{' '}
      <Link href={membersPath(workspaceId)} className="text-accent">
        Membros
      </Link>
      .
    </>
  )
}

type SegmentOption<T extends string> = { value: T; label: string }

/** Controle segmentado do handoff (papel e validade). */
function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: SegmentOption<T>[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="bg-side border-line inline-flex gap-0.5 self-start rounded-lg border p-0.75"
    >
      {options.map((option) => {
        const checked = option.value === value
        return (
          // biome-ignore lint/a11y/useSemanticElements: segmentado com cara de botão; o grupo é um radiogroup
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(option.value)}
            className={`cursor-pointer rounded-md px-3 py-1.5 text-[13.5px] md:py-1 md:text-[13px] ${
              checked
                ? 'bg-surface text-fg font-medium shadow-[0_1px_2px_rgba(0,0,0,.12)]'
                : 'text-fg2'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

const FIELD_LABEL = 'text-fg2 text-[13px] leading-8'

/** "Novo link" (3h; data no passado, 3j). */
function NewLinkForm({ share }: { share: ShareLinks }) {
  const { form } = share
  return (
    <form
      noValidate
      onSubmit={form.onSubmit}
      className="border-line flex flex-col gap-3.5 rounded-[10px] border p-4"
    >
      <span className="text-sm font-semibold">Novo link</span>
      <div className="grid grid-cols-[72px_minmax(0,1fr)] items-start gap-3.5">
        <span className={FIELD_LABEL}>Papel</span>
        <div className="flex flex-col gap-1.5">
          <Segmented
            label="Papel"
            value={form.role}
            onChange={(role) => form.setValue('role', role)}
            options={[
              { value: 'viewer', label: 'Leitor' },
              { value: 'editor', label: 'Editor' },
            ]}
          />
          <span className="text-fg3 text-[12.5px]">
            Editor edita o conteúdo, mas não o título.
          </span>
        </div>

        <span className={FIELD_LABEL}>Validade</span>
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              label="Validade"
              value={form.expiry}
              onChange={(expiry) => form.setValue('expiry', expiry)}
              options={[
                { value: 'never', label: 'Sem validade' },
                { value: 'date', label: 'Até uma data' },
              ]}
            />
            {form.expiry === 'date' && (
              <input
                type="datetime-local"
                aria-label="Expira em"
                aria-invalid={form.error ? true : undefined}
                readOnly={form.isSubmitting}
                {...form.register('expiresAt')}
                className={`bg-bg text-fg h-8 rounded-[7px] border px-2.5 font-mono text-[12.5px] outline-none ${form.error ? 'border-danger' : 'border-line focus:border-accent'}`}
              />
            )}
          </div>
          {form.expiry === 'date' && form.error && (
            <span role="alert" className="text-danger text-[12.5px]">
              {form.error}
            </span>
          )}
        </div>
      </div>
      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={form.isSubmitting}
          className="max-md:h-11 max-md:w-full max-md:text-[15px]"
        >
          Criar link
        </Button>
      </div>
    </form>
  )
}

/** O link recém-criado (3i; 6i): copiar agora, ele não aparece de novo. */
function CreatedLinkCard({ link }: { link: CreatedLink }) {
  return (
    <div className="bg-accent-soft flex flex-col gap-2.5 rounded-xl border border-[color-mix(in_oklch,var(--accent)_40%,transparent)] p-4 md:rounded-[10px]">
      <span className="text-[15px] font-semibold md:text-sm">
        Copie o link agora
      </span>
      <span className="text-fg2 text-[13.5px] leading-normal md:text-[13px]">
        Ele aparece só desta vez e não fica guardado.
        <span className="max-md:hidden">
          {' '}
          Se perder, revogue este e crie outro.
        </span>
      </span>
      <div className="flex flex-col gap-2 md:flex-row">
        <input
          readOnly
          aria-label="Link de compartilhamento"
          value={link.url}
          onFocus={(event) => event.currentTarget.select()}
          className="border-line bg-surface text-fg h-11 min-w-0 truncate rounded-lg border px-3 font-mono text-[12.5px] outline-none md:h-9 md:flex-1 md:rounded-[7px]"
        />
        <Button
          onClick={() => copyText(link.url)}
          className="max-md:h-11.5 max-md:rounded-[10px] max-md:text-[15px] md:h-9"
        >
          <span className="md:hidden">Copiar link</span>
          <span className="max-md:hidden">Copiar</span>
        </Button>
      </div>
      <span className="text-fg2 font-mono text-[11px]">
        {linkSummary(link)}
      </span>
    </div>
  )
}

function ActiveLinks({ share }: { share: ShareLinks }) {
  const { links } = share
  return (
    <div className="flex flex-col gap-2">
      <span className="text-fg3 font-mono text-[10.5px] tracking-[.06em] uppercase">
        Links ativos
      </span>
      {links && links.length === 0 ? (
        <div className="border-line text-fg2 rounded-[10px] border-[1.5px] border-dashed p-4 text-[13.5px]">
          Nenhum link ativo para esta página.
        </div>
      ) : (
        <ul className="border-line m-0 flex list-none flex-col overflow-hidden rounded-xl border p-0 md:rounded-[10px]">
          {links
            ? links.map((link) => (
                <LinkRow
                  key={link.id}
                  link={link}
                  creator={byLine(share, link)}
                  onRevoke={() => share.askRevoke(link)}
                />
              ))
            : [0, 1].map((index) => (
                <li
                  key={index}
                  aria-hidden="true"
                  className="border-line flex items-center gap-3 border-t py-3 pr-2 pl-3.5 first:border-t-0 md:py-2.5"
                >
                  <Skeleton width={58} height={18} className="max-md:hidden" />
                  <span className="flex flex-1 flex-col gap-1">
                    <Skeleton width="12ch" height={13} />
                    <Skeleton width="20ch" height={12} />
                  </span>
                </li>
              ))}
        </ul>
      )}
    </div>
  )
}

/** "Criado por Marina Couto · 20 nov" (ou só a data, se a pessoa saiu). */
function byLine(share: ShareLinks, link: ShareLink) {
  const name = share.creatorName(link)
  const when = createdOn(link.createdAt)
  return name ? `Criado por ${name} · ${when}` : `Criado · ${when}`
}

function LinkRow({
  link,
  creator,
  onRevoke,
}: {
  link: ShareLink
  creator: string
  onRevoke: () => void
}) {
  return (
    <li className="border-line flex items-center gap-2.5 border-t py-3 pr-1.5 pl-3.5 first:border-t-0 md:gap-3 md:py-2.5 md:pr-2">
      <RoleBadge
        value={link.role}
        className="w-14.5 shrink-0 text-center max-md:hidden"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 md:gap-0">
        <span className="truncate text-[14.5px] font-medium md:text-[13.5px]">
          <span className="md:hidden">{linkSummary(link)}</span>
          <span className="max-md:hidden">{expiryLabel(link.expiresAt)}</span>
        </span>
        <span className="text-fg3 truncate text-[12.5px]">{creator}</span>
      </span>
      <button
        type="button"
        onClick={onRevoke}
        className="text-danger hover:bg-danger-soft h-11 shrink-0 cursor-pointer rounded-[7px] px-3 text-sm font-medium md:h-7.5 md:px-2.5 md:text-[13px]"
      >
        Revogar
      </button>
    </li>
  )
}

/** "Revogar este link?" (3k): qual link e o corte na hora. */
function RevokeView({ share, link }: { share: ShareLinks; link: ShareLink }) {
  const name = share.creatorName(link)
  const when = createdOn(link.createdAt)
  const created =
    when === 'agora' ? 'agora' : `${name ? `por ${name} ` : ''}em ${when}`
  return (
    <>
      <Summary>
        <RoleBadge value={link.role} />
        {expiryLabel(link.expiresAt)} · criado {created}
      </Summary>
      <p className="m-0 text-sm leading-[1.6]">
        Quem estiver usando este link perde o acesso na hora, mesmo com a página
        aberta.
      </p>
      <div className="mt-1.5 flex justify-end gap-2">
        <Button
          variant="ghost"
          className="px-3"
          onClick={share.cancelRevoke}
          disabled={share.revokePending}
        >
          Cancelar
        </Button>
        <Button
          variant="danger"
          onClick={share.confirmRevoke}
          disabled={share.revokePending}
        >
          Revogar link
        </Button>
      </div>
    </>
  )
}

function Summary({ children }: { children: ReactNode }) {
  return (
    <div className="bg-side border-line text-fg2 flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-[13px]">
      {children}
    </div>
  )
}
