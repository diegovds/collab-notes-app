import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react'

type NavDrawer = {
  open: boolean
  show: () => void
  close: () => void
}

/**
 * Gaveta de navegação do celular (handoff 6f): o ☰ do topo abre, e escolher
 * um destino, tocar fora ou apertar Esc fecha. No desktop a barra lateral
 * fica sempre à mostra e a gaveta não tem efeito.
 */
export const NavDrawerContext = createContext<NavDrawer>({
  open: false,
  show: () => {},
  close: () => {},
})

export function useNavDrawer() {
  return useContext(NavDrawerContext)
}

/** Estado da gaveta, para o AppShell repassar pelo contexto. */
export function useNavDrawerState(): NavDrawer {
  const [open, setOpen] = useState(false)
  const show = useCallback(() => setOpen(true), [])
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open])

  return { open, show, close }
}
