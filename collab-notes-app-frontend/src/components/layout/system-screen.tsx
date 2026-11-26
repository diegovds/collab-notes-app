import type { ReactNode } from 'react'
import { AuthShell } from './auth-shell'

type SystemScreenProps = {
  title: string
  lead: string
  /** Os botões de 40px, lado a lado (buttonClass({ size: 'action' })) */
  actions: ReactNode
}

/**
 * Telas de sistema (T17, handoff 5p e 5q) e de link inválido (T13): a
 * moldura das telas fora do app com título, uma explicação e as ações.
 */
export function SystemScreen({ title, lead, actions }: SystemScreenProps) {
  return (
    <AuthShell title={title} lead={lead}>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </AuthShell>
  )
}
