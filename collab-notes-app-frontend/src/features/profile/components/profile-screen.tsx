'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import type { GetUsers200 } from '@/api/generated/model'
import { AreaHeader } from '@/components/layout/area-header'
import { PresenceAvatar, presenceHue } from '@/components/presence'
import { SignOutDialog } from '@/components/sign-out-dialog'
import { ThemeSelect } from '@/components/theme-select'
import { Button, buttonClass } from '@/components/ui/button'
import { ConfirmDialog, ConfirmText } from '@/components/ui/confirm-dialog'
import { PasswordField } from '@/components/ui/password-field'
import { Skeleton } from '@/components/ui/skeleton'
import { TextField } from '@/components/ui/text-field'
import { useCurrentUser } from '@/hooks/use-current-user'
import { useSignOutFlow } from '@/hooks/use-sign-out'
import { DELETE_ACCOUNT_PATH } from '@/lib/routes'
import { useAccountForm } from '../hooks/use-account-form'
import { useChangePassword } from '../hooks/use-change-password'

/**
 * T16: o Perfil (handoff 4d–4f). Dados da conta, senha, tema (fora do
 * handoff), sair deste dispositivo e o caminho para excluir a conta.
 */
export function ProfileScreen() {
  const { user } = useCurrentUser()
  if (!user) return <ProfileScreenSkeleton />

  return (
    <ProfileFrame user={user}>
      <AccountCard user={user} />
      <PasswordCard />
      <AppearanceCard />
      <SessionCard />
      <DeleteCard />
    </ProfileFrame>
  )
}

// Altura de cada cartão no desktop, para o skeleton não pular
const CARD_HEIGHTS = [
  ['account', 200],
  ['password', 250],
  ['appearance', 88],
  ['session', 88],
  ['delete', 88],
] as const

export function ProfileScreenSkeleton() {
  return (
    <ProfileFrame>
      {CARD_HEIGHTS.map(([card, height]) => (
        <div
          key={card}
          style={{ height }}
          className="bg-surface border-line rounded-[10px] border"
        />
      ))}
    </ProfileFrame>
  )
}

function ProfileFrame({
  user,
  children,
}: {
  user?: GetUsers200
  children: ReactNode
}) {
  return (
    <>
      <AreaHeader prefix="Conta" title="Perfil" />
      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto box-content flex max-w-180 flex-col gap-4 p-4 md:gap-5 md:p-12">
          <div className="mb-1 flex items-center gap-4">
            {user ? (
              <PresenceAvatar
                name={user.name}
                hue={presenceHue(user.id)}
                size={56}
                ring={false}
              />
            ) : (
              <Skeleton width={56} height={56} className="rounded-full" />
            )}
            <div className="flex min-w-0 flex-col gap-1">
              <h1 className="m-0 truncate text-2xl font-semibold tracking-[-0.02em] md:text-[28px]">
                {user?.name ?? <Skeleton width="10ch" />}
              </h1>
              <span className="text-fg2 truncate text-sm">
                {user?.email ?? <Skeleton width="18ch" />}
              </span>
            </div>
          </div>
          {children}
        </div>
      </div>
    </>
  )
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="bg-surface border-line flex flex-col gap-3.5 rounded-[10px] border p-4 md:p-5">
      <h2 className="m-0 text-[15px] font-semibold">{title}</h2>
      {children}
    </section>
  )
}

/** "Dados da conta": nome e email (4d; email já cadastrado, 4e). */
function AccountCard({ user }: { user: GetUsers200 }) {
  const { register, errors, serverError, onSubmit, isSubmitting } =
    useAccountForm(user)

  return (
    <form noValidate onSubmit={onSubmit}>
      <Card title="Dados da conta">
        <div className="grid gap-3.5 md:grid-cols-2">
          <TextField
            compact
            label="Nome"
            autoComplete="name"
            readOnly={isSubmitting}
            error={errors.name?.message}
            {...register('name')}
          />
          <TextField
            compact
            label="Email"
            type="email"
            autoComplete="email"
            readOnly={isSubmitting}
            error={errors.email?.message}
            {...register('email')}
          />
        </div>
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <span
            className={`flex-1 text-[13px] leading-normal ${serverError ? 'text-danger' : 'text-fg3'}`}
          >
            {serverError ??
              'Trocar o email não encerra suas sessões. O próximo login já usa o email novo.'}
          </span>
          <Button type="submit" disabled={isSubmitting} className="shrink-0">
            Salvar alterações
          </Button>
        </div>
      </Card>
    </form>
  )
}

/** "Senha" (4d; senha atual incorreta, 4e; confirmação, 4f). */
function PasswordCard() {
  const password = useChangePassword()
  const { register, errors } = password

  return (
    <form noValidate onSubmit={password.onSubmit}>
      <Card title="Senha">
        <div className="grid gap-3.5 md:grid-cols-2">
          <TextField
            compact
            label="Senha atual"
            type="password"
            autoComplete="current-password"
            readOnly={password.pending}
            error={errors.currentPassword?.message}
            {...register('currentPassword')}
          />
          <PasswordField
            compact
            label="Nova senha"
            autoComplete="new-password"
            hint="De 6 a 72 caracteres"
            readOnly={password.pending}
            error={errors.newPassword?.message}
            {...register('newPassword')}
          />
        </div>
        <div className="bg-warn-soft text-warn flex flex-col gap-3 rounded-lg px-4 py-3 text-[13.5px] leading-normal md:flex-row md:items-center md:gap-4">
          <span className="flex-1">
            Trocar a senha encerra todas as suas sessões, inclusive esta.
            Depois, você entra de novo.
          </span>
          <Button
            type="submit"
            variant="secondary"
            disabled={password.pending}
            className="shrink-0"
          >
            Trocar senha
          </Button>
        </div>
        {password.serverError && (
          <span role="alert" className="text-danger text-[12.5px]">
            {password.serverError}
          </span>
        )}
      </Card>

      <ConfirmDialog
        open={password.confirming}
        title="Trocar a senha?"
        confirmLabel="Trocar e sair"
        tone="primary"
        pending={password.pending}
        onConfirm={password.confirm}
        onCancel={password.cancel}
      >
        <ConfirmText>
          Todas as suas sessões serão encerradas, inclusive esta. Depois, entre
          de novo com a senha nova.
        </ConfirmText>
      </ConfirmDialog>
    </form>
  )
}

/** "Sessão": sai só deste dispositivo (com o aviso de edições pendentes). */
/** Tema: Sistema (padrão), Claro ou Escuro. Vale para este navegador. */
function AppearanceCard() {
  return (
    <section className="bg-surface border-line flex flex-col gap-4 rounded-[10px] border p-4 md:flex-row md:items-center md:gap-5 md:p-5">
      <div className="flex flex-1 flex-col gap-1">
        <h2 className="m-0 text-[15px] font-semibold">Aparência</h2>
        <span className="text-fg2 text-[13.5px] leading-[1.55]">
          Sistema segue o tema do dispositivo. Vale para este navegador.
        </span>
      </div>
      <ThemeSelect />
    </section>
  )
}

function SessionCard() {
  const signOut = useSignOutFlow()

  return (
    <section className="bg-surface border-line flex items-center gap-4 rounded-[10px] border p-4 md:p-5">
      <div className="flex flex-1 flex-col gap-1">
        <h2 className="m-0 text-[15px] font-semibold">Sessão</h2>
        <span className="text-fg2 text-[13.5px]">
          Sai só deste dispositivo.
        </span>
      </div>
      <Button
        variant="secondary"
        onClick={signOut.request}
        disabled={signOut.isPending}
      >
        Sair
      </Button>
      <SignOutDialog
        open={signOut.confirming}
        onCancel={signOut.cancel}
        onConfirm={signOut.confirm}
      />
    </section>
  )
}

/** "Excluir conta": leva à tela das escolhas (4g). */
function DeleteCard() {
  return (
    <section className="flex flex-col gap-4 rounded-[10px] border border-[color-mix(in_oklch,var(--danger)_45%,transparent)] p-4 md:flex-row md:items-center md:gap-5 md:p-5">
      <div className="flex flex-1 flex-col gap-1">
        <h2 className="m-0 text-[15px] font-semibold">Excluir conta</h2>
        <span className="text-fg2 text-[13.5px] leading-[1.55]">
          Antes, você decide o que acontece com cada workspace em que é owner.
        </span>
      </div>
      <Link
        href={DELETE_ACCOUNT_PATH}
        className={buttonClass({
          variant: 'danger',
          className: 'shrink-0 whitespace-nowrap',
        })}
      >
        Excluir conta…
      </Link>
    </section>
  )
}
