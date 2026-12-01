import { useSyncExternalStore } from 'react'
import {
  getResolvedTheme,
  getThemePreference,
  type ResolvedTheme,
  setThemePreference,
  subscribeTheme,
  type ThemePreference,
} from '@/lib/theme'

/**
 * A escolha de tema (Sistema, Claro, Escuro) e o tema em uso. `null`
 * enquanto não dá para saber (servidor e hidratação): quem mostra a escolha
 * deve esperar, para não marcar a opção errada por um instante.
 */
export function useTheme(): {
  preference: ThemePreference | null
  resolved: ResolvedTheme | null
  setPreference: (preference: ThemePreference) => void
} {
  const preference = useSyncExternalStore(
    subscribeTheme,
    getThemePreference,
    () => null,
  )
  const resolved = useSyncExternalStore(
    subscribeTheme,
    getResolvedTheme,
    () => null,
  )
  return { preference, resolved, setPreference: setThemePreference }
}
