import { workspacePath } from './routes'

/**
 * Último workspace usado, só neste navegador (brief, T2): o back-end não
 * registra. Quem abre um workspace grava; o login lê para saber para onde ir.
 */

const KEY = 'collab-notes:last-workspace'

export function getLastWorkspaceId() {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null // modo privado, storage bloqueado ou renderização no servidor
  }
}

export function setLastWorkspaceId(workspaceId: string) {
  try {
    localStorage.setItem(KEY, workspaceId)
  } catch {}
}

/**
 * Para onde vai quem está logado (brief, T2 e T3): o último workspace usado
 * neste navegador; se ele não existir mais (ou não houver), o primeiro da
 * lista; sem nenhum workspace, a tela de boas-vindas.
 */
export function workspaceHome(workspaces: { id: string }[]) {
  const lastId = getLastWorkspaceId()
  const target =
    workspaces.find((workspace) => workspace.id === lastId) ?? workspaces[0]
  return target ? workspacePath(target.id) : '/welcome'
}
