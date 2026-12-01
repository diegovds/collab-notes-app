/**
 * Caminhos das telas do app (rotas em inglês; mapa completo no brief). Um
 * lugar só, para nenhum link montar a URL à mão.
 */

export const workspacePath = (workspaceId: string) =>
  `/workspaces/${workspaceId}`

export const pagePath = (workspaceId: string, pageId: string) =>
  `/workspaces/${workspaceId}/pages/${pageId}`

export const membersPath = (workspaceId: string) =>
  `/workspaces/${workspaceId}/members`

export const trashPath = (workspaceId: string) =>
  `/workspaces/${workspaceId}/trash`

export const settingsPath = (workspaceId: string) =>
  `/workspaces/${workspaceId}/settings`

/** Login; com `reason`, o aviso de por que a pessoa chegou lá (useSignInParams) */
export const signInPath = (reason?: string) =>
  reason ? `/sign-in?reason=${reason}` : '/sign-in'

export const PROFILE_PATH = '/profile'

/** Excluir a conta (T16): a tela das escolhas de cada workspace (handoff 4g) */
export const DELETE_ACCOUNT_PATH = '/profile/delete'

/** A página aberta, pela URL (`.../pages/:pageId`); null fora de uma página. */
export function pageIdFromPath(pathname: string) {
  return pathname.match(/\/pages\/([^/]+)/)?.[1] ?? null
}
