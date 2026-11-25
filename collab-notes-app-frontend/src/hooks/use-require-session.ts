import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { useHasSession } from './use-has-session'

/**
 * Rotas que exigem sessão: sem ela, vai ao login. Também acontece quando a
 * pessoa sai em outra aba. `redirecting` só fica true com a certeza de que
 * não há sessão; enquanto não se sabe (servidor, hidratação), a tela
 * aparece com os skeletons dela.
 */
export function useRequireSession() {
  const router = useRouter()
  const hasSession = useHasSession()

  // Navegar é sincronizar com algo de fora do React: efeito, não render
  useEffect(() => {
    if (hasSession === false) router.replace('/sign-in')
  }, [hasSession, router])

  return { redirecting: hasSession === false }
}
