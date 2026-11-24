import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthShell } from '@/components/layout/auth-shell'
import {
  SignInForm,
  SignInFromUrl,
} from '@/features/auth/components/sign-in-form'

export const metadata: Metadata = {
  title: 'Entrar · Collab Notes',
}

export default function SignInPage() {
  return (
    <AuthShell title="Entrar">
      {/* O fallback é o próprio formulário, sem o aviso da URL: nada pula */}
      <Suspense fallback={<SignInForm />}>
        <SignInFromUrl />
      </Suspense>
    </AuthShell>
  )
}
