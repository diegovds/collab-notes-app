import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthShell } from '@/components/layout/auth-shell'
import { PagePeek } from '@/features/auth/components/page-peek'
import {
  SignInForm,
  SignInFromUrl,
} from '@/features/auth/components/sign-in-form'

export const metadata: Metadata = {
  title: 'Entrar · Collab Notes',
}

export default function SignInPage() {
  return (
    <AuthShell title="Entrar" visual={<PagePeek />}>
      {/* O fallback é o próprio formulário, sem o aviso da URL: nada pula */}
      <Suspense fallback={<SignInForm />}>
        <SignInFromUrl />
      </Suspense>
    </AuthShell>
  )
}
