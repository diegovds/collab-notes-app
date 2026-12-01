'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { AreaHeader } from '@/components/layout/area-header'
import { Monogram } from '@/components/monogram'
import { ROLE_LABELS } from '@/components/role-label'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { nameList } from '@/lib/name-list'
import { PROFILE_PATH } from '@/lib/routes'
import {
  type ChooseOwner,
  type JustLeave,
  useDeleteAccount,
} from '../hooks/use-delete-account'
import { DELETE_WORD } from '../schemas'

/**
 * T16, excluir a conta (handoff 4g–4j): o que acontece com cada workspace
 * em que a pessoa é owner, as escolhas de novo owner e a confirmação com
 * EXCLUIR (sem senha: o back-end não a confere, e pedir daria uma falsa
 * sensação de segurança, diz o brief).
 */
export function DeleteAccountScreen() {
  const account = useDeleteAccount()
  const { check } = account

  if (!check) return <DeleteAccountSkeleton />

  const nothingOwned =
    account.deletedWithAccount.length === 0 &&
    account.choose.length === 0 &&
    account.justLeave.length === 0

  return (
    <DeleteFrame>
      {account.conflict && (
        <p
          role="alert"
          className="bg-danger-soft m-0 rounded-lg px-4 py-3 text-[13.5px] leading-normal"
        >
          <strong className="text-danger font-semibold">
            {account.conflict}
          </strong>{' '}
          <span className="text-fg2">
            Algo mudou enquanto você decidia: a lista foi atualizada. Escolha de
            novo.
          </span>
        </p>
      )}

      {nothingOwned && (
        <p className="text-fg2 m-0 text-sm leading-[1.6]">
          Você não é owner de nenhum workspace: com a conta excluída, você só
          sai deles.
        </p>
      )}

      {account.deletedWithAccount.length > 0 && (
        <Group label="Excluído junto com a conta">
          {account.deletedWithAccount.map((item) => (
            <Row
              key={item.workspaceId}
              name={item.name}
              meta="Só você é membro. O workspace e todas as páginas são excluídos."
            />
          ))}
        </Group>
      )}

      {account.choose.length > 0 && (
        <Group label="Escolha quem vira owner">
          {account.choose.map((item) => (
            <ChooseRow
              key={item.workspaceId}
              item={item}
              value={account.picks[item.workspaceId] ?? ''}
              invalid={!!account.conflict && !account.picks[item.workspaceId]}
              onChange={(userId) => account.pick(item.workspaceId, userId)}
            />
          ))}
        </Group>
      )}

      {account.justLeave.length > 0 && (
        <Group label="Você só sai">
          {account.justLeave.map((item) => (
            <Row
              key={item.workspaceId}
              name={item.name}
              selected
              meta={leaveMeta(item)}
            />
          ))}
        </Group>
      )}

      <div className="flex flex-col gap-3 rounded-[10px] border border-[color-mix(in_oklch,var(--danger)_45%,transparent)] p-4 md:p-5">
        <label htmlFor="delete-account" className="text-sm font-semibold">
          Digite {DELETE_WORD} para confirmar
        </label>
        <input
          id="delete-account"
          autoComplete="off"
          spellCheck={false}
          placeholder={DELETE_WORD}
          readOnly={account.pending}
          {...account.register('confirmation')}
          className="bg-bg text-fg placeholder:text-fg3 border-line focus:border-accent h-11 rounded-[7px] border px-3 font-mono text-sm outline-none md:h-10"
        />
        <div className="flex flex-col items-stretch gap-3 md:flex-row md:items-center md:justify-end">
          {account.blocker && (
            <span className="text-fg2 text-[13px] md:text-right">
              {account.blocker}
            </span>
          )}
          <Button
            variant="danger"
            onClick={account.confirm}
            disabled={!account.ready || account.pending}
            className="disabled:opacity-40 max-md:h-11"
          >
            Excluir conta
          </Button>
        </div>
      </div>
    </DeleteFrame>
  )
}

function leaveMeta({ owners }: JustLeave) {
  if (owners.length === 0) return 'Há outro owner. Nada a decidir.'
  return owners.length === 1
    ? `${owners[0]} também é owner. Nada a decidir.`
    : `${nameList(owners)} também são owners. Nada a decidir.`
}

export function DeleteAccountSkeleton() {
  return (
    <DeleteFrame>
      <Group label={<Skeleton width="20ch" />}>
        {[0, 1].map((index) => (
          <div
            key={index}
            className="bg-surface border-line h-16 rounded-[10px] border"
          />
        ))}
      </Group>
    </DeleteFrame>
  )
}

function DeleteFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <AreaHeader prefix="Conta" title="Excluir conta" />
      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto box-content flex max-w-190 flex-col gap-5 p-4 md:gap-6 md:p-12">
          <div className="flex flex-col gap-2">
            <Link
              href={PROFILE_PATH}
              className="text-fg2 hover:text-fg mb-2 self-start text-[13.5px]"
            >
              ← Perfil
            </Link>
            <h1 className="m-0 text-[28px] font-bold tracking-[-0.02em] md:text-[30px]">
              Excluir sua conta
            </h1>
            <p className="text-fg2 m-0 text-[14.5px] leading-[1.6]">
              Um workspace nunca fica sem owner. Veja o que acontece com cada
              workspace em que você é owner e escolha um novo owner onde for
              preciso.
            </p>
          </div>
          {children}
        </div>
      </div>
    </>
  )
}

function Group({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-fg3 m-0 font-mono text-[10.5px] font-normal tracking-[.06em] uppercase">
        {label}
      </h2>
      {children}
    </section>
  )
}

const ROW =
  'bg-surface border-line flex flex-wrap items-center gap-x-3.5 gap-y-3 rounded-[10px] border px-4 py-3.5'

function Row({
  name,
  meta,
  selected = false,
  tag,
  children,
}: {
  name: string
  meta: string
  selected?: boolean
  tag?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className={ROW}>
      <Monogram name={name} selected={selected} large />
      <span className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-2 text-[14.5px] font-semibold">
          <span className="truncate">{name}</span>
          {tag}
        </span>
        <span className="text-fg2 text-[13px]">{meta}</span>
      </span>
      {children}
    </div>
  )
}

/** Única owner com outros membros: escolher quem vira owner (4g–4j). */
function ChooseRow({
  item,
  value,
  invalid,
  onChange,
}: {
  item: ChooseOwner
  value: string
  invalid: boolean
  onChange: (userId: string) => void
}) {
  const count = `${item.memberCount} ${item.memberCount === 1 ? 'membro' : 'membros'}`
  return (
    <Row
      name={item.name}
      meta={`Você é o único owner${item.updated ? ' agora' : ''} · ${count}`}
      tag={
        item.updated && (
          <span className="bg-danger-soft text-danger shrink-0 rounded-full px-1.75 py-0.5 font-mono text-[10px] font-normal uppercase">
            Atualizado
          </span>
        )
      }
    >
      <span className="relative inline-flex w-full md:w-auto md:min-w-50">
        <select
          aria-label={`Novo owner de ${item.name}`}
          aria-invalid={invalid ? true : undefined}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={`bg-bg h-11 w-full cursor-pointer appearance-none rounded-[7px] border pr-8 pl-3 text-[13px] font-medium md:h-9 ${value ? 'text-fg' : 'text-fg3'} ${invalid ? 'border-danger' : 'border-line'}`}
        >
          <option value="" disabled>
            Escolher membro
          </option>
          {item.candidates.map((candidate) => (
            <option key={candidate.userId} value={candidate.userId}>
              {candidate.role
                ? `${candidate.name} · ${ROLE_LABELS[candidate.role]}`
                : candidate.name}
            </option>
          ))}
        </select>
        <svg
          width="10"
          height="10"
          viewBox="0 0 10 10"
          aria-hidden="true"
          className="text-fg pointer-events-none absolute top-1/2 right-3 -translate-y-1/2"
        >
          <path
            d="M2 3.5l3 3 3-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>
      </span>
    </Row>
  )
}
