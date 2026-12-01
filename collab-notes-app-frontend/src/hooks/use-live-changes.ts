import { useSyncExternalStore } from 'react'

/**
 * Mudanças feitas por outra pessoa, para destacar na tela por alguns
 * segundos (brief, T4 e T14: "indicar o que mudou e quem mudou"; handoff 2e
 * e 3l). Quem recebe os eventos do workspace marca (`markLiveChange`); a
 * linha da árvore ou de Membros lê (`useLiveChange`) e se pinta na cor de
 * quem mudou.
 *
 * Chaves: `page:<id>` (árvore) e `member:<userId>` (Membros).
 */
export type LiveChange = {
  actorId: string
  /** Nome completo de quem mudou (para o title) */
  actorName: string
  /** O que aconteceu: created, updated, restored, added, role */
  kind: 'created' | 'updated' | 'restored' | 'added' | 'role'
}

const VISIBLE_MS = 8000

const changes = new Map<string, LiveChange>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

export function markLiveChange(key: string, change: LiveChange) {
  clearTimeout(timers.get(key))
  changes.set(key, change)
  timers.set(
    key,
    setTimeout(() => {
      changes.delete(key)
      timers.delete(key)
      emit()
    }, VISIBLE_MS),
  )
  emit()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** A mudança ao vivo de uma linha (undefined: nada a destacar). */
export function useLiveChange(key: string) {
  return useSyncExternalStore(
    subscribe,
    () => changes.get(key),
    () => undefined,
  )
}

/** "Marina Couto" → "Marina", para a etiqueta. */
export const firstNameOf = (name: string) => name.trim().split(/\s+/)[0] ?? name
