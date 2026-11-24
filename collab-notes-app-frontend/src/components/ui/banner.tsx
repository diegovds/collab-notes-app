import type { ReactNode } from 'react'

type BannerProps = {
  tone?: 'info' | 'error'
  children: ReactNode
}

// Faixas de aviso do handoff: info em accent-soft; erro em danger-soft
const TONES = {
  info: 'bg-accent-soft text-fg',
  error: 'bg-danger-soft text-danger font-medium',
} as const

/** Aviso no topo de um formulário (ex.: sessão expirada, falha de conexão). */
export function Banner({ tone = 'info', children }: BannerProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-lg px-3.5 py-3 text-sm leading-normal ${TONES[tone]}`}
    >
      {children}
    </div>
  )
}
