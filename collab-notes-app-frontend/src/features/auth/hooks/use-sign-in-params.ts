import { useSearchParams } from 'next/navigation'

// Motivos de chegar ao login (handoff: telas 5g e 5h)
const REASONS = {
  expired: 'Sua sessão expirou. Entre de novo.',
  pwchanged: 'Senha alterada. Entre de novo.',
} as const

/**
 * Lê da URL por que a pessoa chegou ao login (?reason=expired|pwchanged) e
 * o email já conhecido (?email=, vindo do atalho do cadastro).
 * Usa useSearchParams: quem renderiza precisa estar dentro de <Suspense>.
 */
export function useSignInParams() {
  const params = useSearchParams()
  const reason = params.get('reason')

  return {
    notice:
      reason && reason in REASONS
        ? REASONS[reason as keyof typeof REASONS]
        : null,
    email: params.get('email') ?? '',
  }
}
