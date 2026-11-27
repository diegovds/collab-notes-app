'use client'

import { toast as toasts, useToast } from '@/hooks/use-toast'

/**
 * O toast do handoff: centralizado embaixo (bottom 24), fundo --fg, texto
 * --bg, ponto verde (sucesso) ou vermelho (erro) e, quando houver, a ação
 * sublinhada (Desfazer, Abrir). Com o mouse em cima, o tempo para.
 */
export function Toaster() {
  const toast = useToast()
  if (!toast) return null

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: mouse e foco só pausam o tempo do aviso; a ação é o botão
    <div
      key={toast.id}
      role={toast.tone === 'error' ? 'alert' : 'status'}
      onMouseEnter={toasts.pause}
      onMouseLeave={toasts.resume}
      onFocus={toasts.pause}
      onBlur={toasts.resume}
      className={`bg-fg text-bg fixed bottom-6 left-1/2 z-50 flex max-w-[calc(100%-32px)] -translate-x-1/2 items-center gap-3 rounded-[10px] py-2 pl-4 text-[13.5px] shadow-[0_10px_30px_rgba(0,0,0,.22)] ${toast.action ? 'pr-2' : 'pr-4'}`}
    >
      <span
        aria-hidden="true"
        className={`size-2 shrink-0 rounded-full ${toast.tone === 'error' ? 'bg-danger' : 'bg-ok'}`}
      />
      <span className="py-1.5">{toast.message}</span>
      {toast.action && (
        <button
          type="button"
          onClick={() => {
            toast.action?.onClick()
            toasts.dismiss()
          }}
          className="text-bg h-7.5 shrink-0 cursor-pointer rounded-md px-2.5 text-[13px] font-semibold underline underline-offset-3"
        >
          {toast.action.label}
        </button>
      )}
    </div>
  )
}
