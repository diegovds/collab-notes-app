import type { Metadata } from 'next'
import { AuthShell } from '@/components/layout/auth-shell'
import { PagePeek } from '@/features/auth/components/page-peek'
import { SignUpForm } from '@/features/auth/components/sign-up-form'

export const metadata: Metadata = {
  title: 'Criar conta · Collab Notes',
}

export default function SignUpPage() {
  return (
    <AuthShell
      title="Criar conta"
      lead="Depois você cria um workspace ou entra no de outra pessoa pelo seu email."
      visual={<PagePeek />}
    >
      <SignUpForm />
    </AuthShell>
  )
}
