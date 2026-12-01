import { useCallback } from 'react'
import { toast } from '@/hooks/use-toast'
import { pagePath } from '@/lib/routes'

/** Copia um texto para a área de transferência, com o aviso de sempre. */
export async function copyText(text: string, success = 'Link copiado') {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(success)
    return true
  } catch {
    toast.error('Não foi possível copiar o link')
    return false
  }
}

/**
 * Copia o link interno de uma página (para membros: quem não é membro cai em
 * "não encontrado"; para fora do workspace, o caminho é o Compartilhar).
 */
export function useCopyPageLink() {
  return useCallback((workspaceId: string, pageId: string) => {
    const url = new URL(pagePath(workspaceId, pageId), window.location.origin)
    return copyText(url.href)
  }, [])
}
