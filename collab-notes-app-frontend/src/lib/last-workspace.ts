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
