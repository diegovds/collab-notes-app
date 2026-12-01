import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { signInPath } from '@/lib/routes'
import { recentSessionEndReason } from '@/lib/session'
import { useHasSession } from './use-has-session'

/**
 * Rotas que exigem sessão: sem ela, vai ao login. Também acontece quando a
 * pessoa sai em outra aba (com o aviso dela, se trocou a senha ou excluiu
 * a conta lá). `redirecting` só fica true com a certeza de que
 * não há sessão; enquanto não se sabe (servidor, hidratação), a tela
 * aparece com os skeletons dela.
 */
export function useRequireSession() {
  const router = useRouter()
  const hasSession = useHasSession()

  // Navegar é sincronizar com algo de fora do React: efeito, não render
  useEffect(() => {
    if (hasSession === false) {
      router.replace(signInPath(recentSessionEndReason() ?? undefined))
    }
  }, [hasSession, router])

  return { redirecting: hasSession === false }
}
