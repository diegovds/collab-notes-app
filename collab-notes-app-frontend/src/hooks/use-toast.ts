import { useSyncExternalStore } from 'react'

export type ToastAction = { label: string; onClick: () => void }

export type Toast = {
  id: number
  tone: 'success' | 'error'
  message: string
  /** Botão sublinhado à direita (Desfazer, Abrir…); some junto com o toast */
  action?: ToastAction
}

type ToastOptions = {
  action?: ToastAction
  /** Quanto tempo fica (ms). Com ação, o padrão é mais longo */
  duration?: number
}

/**
 * Confirmação de sucesso e aviso de erro depois das ações (handoff,
 * "Toast"). Um de cada vez: o novo substitui o anterior. Fica fora do React
 * para qualquer hook de mutação poder avisar (`toast.error(...)`).
 * Com o mouse em cima, o tempo para (dá para alcançar o Desfazer).
 */
const DURATION_MS = 5000
const ACTION_DURATION_MS = 8000

let current: Toast | null = null
let nextId = 1
let timer: ReturnType<typeof setTimeout> | undefined
let remaining = 0
let startedAt = 0
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

function startTimer(ms: number) {
  clearTimeout(timer)
  remaining = ms
  startedAt = Date.now()
  timer = setTimeout(dismiss, ms)
}

function show(
  tone: Toast['tone'],
  message: string,
  { action, duration }: ToastOptions = {},
) {
  current = { id: nextId++, tone, message, action }
  emit()
  startTimer(duration ?? (action ? ACTION_DURATION_MS : DURATION_MS))
}

function dismiss() {
  clearTimeout(timer)
  current = null
  emit()
}

export const toast = {
  success: (message: string, options?: ToastOptions) =>
    show('success', message, options),
  error: (message: string, options?: ToastOptions) =>
    show('error', message, options),
  dismiss,
  /** Mouse em cima: o tempo para */
  pause: () => {
    if (!current) return
    clearTimeout(timer)
    remaining -= Date.now() - startedAt
  },
  /** Mouse saiu: continua de onde parou */
  resume: () => {
    if (current) startTimer(Math.max(remaining, 1000))
  },
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** O toast à mostra agora (null: nenhum). */
export function useToast() {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  )
}
