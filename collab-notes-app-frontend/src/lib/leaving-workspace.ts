/**
 * Workspaces que a própria pessoa está deixando agora (saindo ou excluindo).
 * O servidor fecha o canal de eventos (4403/4404) antes da resposta chegar;
 * sem esta marca, o canal buscaria a lista de workspaces de novo e a tela
 * cairia no "não encontrado" antes da navegação para o próximo destino.
 */
const leaving = new Set<string>()

export function markLeaving(workspaceId: string) {
  leaving.add(workspaceId)
}

export function unmarkLeaving(workspaceId: string) {
  leaving.delete(workspaceId)
}

export const isLeaving = (workspaceId: string) => leaving.has(workspaceId)
