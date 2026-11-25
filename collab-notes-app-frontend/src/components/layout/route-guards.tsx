'use client'

import type { ReactNode } from 'react'
import { useGuestOnly } from '@/hooks/use-guest-only'
import { useRequireSession } from '@/hooks/use-require-session'

/*
 * A sessão só é conhecida no navegador (marca no localStorage; os tokens são
 * cookies httpOnly do domínio da API, que o servidor do Next não vê). Por
 * isso os dois guards renderizam a tela enquanto não se sabe: no servidor
 * ela sai como casca estática (skeletons), o que o Next precisa para a
 * navegação instantânea (cacheComponents). Um guard que devolvesse null no
 * servidor tiraria a página da renderização, e o Next acusa isso no console.
 */

/**
 * Telas que exigem sessão. Sem sessão, some e vai ao login. Os dados não
 * vazam enquanto isso: sem a marca, o mutator nem chama a API.
 */
export function RequireSession({ children }: { children: ReactNode }) {
  const { redirecting } = useRequireSession()
  return redirecting ? null : children
}

/** Telas só para quem não entrou. Com sessão, some e vai ao app. */
export function GuestOnly({ children }: { children: ReactNode }) {
  const { redirecting } = useGuestOnly()
  return redirecting ? null : children
}
