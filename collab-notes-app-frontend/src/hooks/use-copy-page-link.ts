import { useCallback } from 'react'
import { toast } from '@/hooks/use-toast'
import { pagePath } from '@/lib/routes'

/**
 * Copia o link interno de uma página (para membros: quem não é membro cai em
 * "não encontrado"; para fora do workspace, o caminho é o Compartilhar).
 */
export function useCopyPageLink() {
  return useCallback(async (workspaceId: string, pageId: string) => {
    const url = new URL(pagePath(workspaceId, pageId), window.location.origin)
    try {
      await navigator.clipboard.writeText(url.href)
      toast.success('Link copiado')
    } catch {
      toast.error('Não foi possível copiar o link')
    }
  }, [])
}
