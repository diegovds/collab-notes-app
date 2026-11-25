import { useSyncExternalStore } from 'react'

export type Toast = {
  id: number
  tone: 'success' | 'error'
  message: string
}

/**
 * Confirmação de sucesso e aviso de erro depois das ações (handoff,
 * "Toast"). Um de cada vez: o novo substitui o anterior. Fica fora do React
 * para qualquer hook de mutação poder avisar (`toast.error(...)`).
 */
const DURATION_MS = 5000

let current: Toast | null = null
let nextId = 1
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

function show(tone: Toast['tone'], message: string) {
  clearTimeout(timer)
  current = { id: nextId++, tone, message }
  emit()
  timer = setTimeout(dismiss, DURATION_MS)
}

function dismiss() {
  clearTimeout(timer)
  current = null
  emit()
}

export const toast = {
  success: (message: string) => show('success', message),
  error: (message: string) => show('error', message),
  dismiss,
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
