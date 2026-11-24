'use client'

import Link from 'next/link'
import { Banner } from '@/components/ui/banner'
import { Button } from '@/components/ui/button'
import { PasswordField } from '@/components/ui/password-field'
import { TextField } from '@/components/ui/text-field'
import { useSignUpForm } from '../hooks/use-sign-up-form'

/** T1: formulário de cadastro (telas 5a–5d do handoff). */
export function SignUpForm() {
  const { register, errors, email, onSubmit, isSubmitting } = useSignUpForm()
  const serverError = errors.root?.server?.message

  return (
    <>
      {serverError && <Banner tone="error">{serverError}</Banner>}

      <form
        noValidate
        onSubmit={onSubmit}
        aria-busy={isSubmitting}
        className={`flex flex-col gap-4 ${isSubmitting ? 'opacity-60' : ''}`}
      >
        <TextField
          label="Nome"
          autoComplete="name"
          readOnly={isSubmitting}
          error={errors.name?.message}
          {...register('name')}
        />

        <TextField
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          readOnly={isSubmitting}
          error={
            errors.email?.type === 'conflict' ? (
              <>
                {errors.email.message} ·{' '}
                <Link
                  href={`/sign-in?email=${encodeURIComponent(email)}`}
                  className="text-accent font-medium"
                >
                  Entrar com este email
                </Link>
              </>
            ) : (
              errors.email?.message
            )
          }
          {...register('email')}
        />

        <PasswordField
          label="Senha"
          autoComplete="new-password"
          readOnly={isSubmitting}
          hint="De 6 a 72 caracteres"
          error={errors.password?.message}
          {...register('password')}
        />

        <Button type="submit" size="lg" block disabled={isSubmitting}>
          {isSubmitting ? 'Criando conta…' : 'Criar conta'}
        </Button>
      </form>

      <p className="text-fg2 m-0 text-center text-[13.5px]">
        Já tem conta?{' '}
        <Link href="/sign-in" className="text-accent font-medium">
          Entrar
        </Link>
      </p>
    </>
  )
}
