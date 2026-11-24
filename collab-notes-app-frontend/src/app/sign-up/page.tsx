import type { Metadata } from 'next'
import { AuthShell } from '@/components/layout/auth-shell'
import { SignUpForm } from '@/features/auth/components/sign-up-form'

export const metadata: Metadata = {
  title: 'Criar conta · Collab Notes',
}

export default function SignUpPage() {
  return (
    <AuthShell title="Criar conta">
      <SignUpForm />
    </AuthShell>
  )
}
