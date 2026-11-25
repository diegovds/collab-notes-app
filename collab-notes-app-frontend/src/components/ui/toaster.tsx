'use client'

import { useToast } from '@/hooks/use-toast'

/**
 * O toast do handoff: centralizado embaixo (bottom 24), fundo --fg, texto
 * --bg, ponto verde (sucesso) ou vermelho (erro).
 */
export function Toaster() {
  const toast = useToast()
  if (!toast) return null

  return (
    <div
      key={toast.id}
      role={toast.tone === 'error' ? 'alert' : 'status'}
      className="bg-fg text-bg fixed bottom-6 left-1/2 z-50 flex max-w-[calc(100%-32px)] -translate-x-1/2 items-center gap-2.5 rounded-[10px] px-4 py-3 text-sm shadow-[0_10px_30px_rgba(0,0,0,.22)]"
    >
      <span
        aria-hidden="true"
        className={`size-2 shrink-0 rounded-full ${toast.tone === 'error' ? 'bg-danger' : 'bg-ok'}`}
      />
      {toast.message}
    </div>
  )
}
