'use client'

import Link from 'next/link'
import { Banner } from '@/components/ui/banner'
import { Button } from '@/components/ui/button'
import { PasswordField } from '@/components/ui/password-field'
import { TextField } from '@/components/ui/text-field'
import { useSignInForm } from '../hooks/use-sign-in-form'
import { useSignInParams } from '../hooks/use-sign-in-params'

type SignInFormProps = {
  /** Por que a pessoa chegou aqui (sessão expirada, senha alterada) */
  notice?: string | null
  defaultEmail?: string
}

/** T2: formulário de login (telas 5e–5h do handoff). */
export function SignInForm({ notice = null, defaultEmail }: SignInFormProps) {
  const { register, errors, onSubmit, isSubmitted, isSubmitting } =
    useSignInForm(defaultEmail)
  const serverError = errors.root?.server?.message

  return (
    <>
      {serverError ? (
        <Banner tone="error">{serverError}</Banner>
      ) : (
        notice && !isSubmitted && <Banner>{notice}</Banner>
      )}

      <form
        noValidate
        onSubmit={onSubmit}
        aria-busy={isSubmitting}
        className={`flex flex-col gap-4 ${isSubmitting ? 'opacity-60' : ''}`}
      >
        <TextField
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          readOnly={isSubmitting}
          error={errors.email?.message}
          {...register('email')}
        />

        <PasswordField
          label="Senha"
          autoComplete="current-password"
          readOnly={isSubmitting}
          error={errors.password?.message}
          {...register('password')}
        />

        <Button type="submit" size="lg" block disabled={isSubmitting}>
          {isSubmitting ? 'Entrando…' : 'Entrar'}
        </Button>
      </form>

      <p className="text-fg2 m-0 text-center text-[13.5px]">
        Não tem conta?{' '}
        <Link href="/sign-up" className="text-accent font-medium">
          Criar conta
        </Link>
      </p>
    </>
  )
}

/**
 * O mesmo formulário, com o aviso e o email lidos da URL. Lê searchParams,
 * então a página o coloca dentro de <Suspense> (Next 16, cacheComponents).
 */
export function SignInFromUrl() {
  const { notice, email } = useSignInParams()
  return <SignInForm notice={notice} defaultEmail={email} />
}
