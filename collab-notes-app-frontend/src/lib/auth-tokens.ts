/**
 * Tokens da sessão.
 *
 * - Token de acesso (JWT, 15 min): só em memória. Some ao recarregar a página;
 *   a primeira requisição recebe 401 e o mutator renova com o refresh token.
 * - Refresh token (30 dias): no localStorage, para a sessão sobreviver a
 *   recarregar e fechar a aba. Fica exposto a XSS, como qualquer dado do
 *   localStorage. O back-end o devolve no corpo da resposta, não em cookie,
 *   então não há como guardá-lo num cookie httpOnly sem mudar a API.
 */

const REFRESH_TOKEN_KEY = "collab-notes:refresh-token";

let accessToken: string | null = null;

export type Tokens = { token: string; refreshToken: string };

export function getAccessToken() {
  return accessToken;
}

export function getRefreshToken() {
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null; // modo privado, storage bloqueado ou renderização no servidor
  }
}

export function setTokens({ token, refreshToken }: Tokens) {
  accessToken = token;
  try {
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  } catch {
    // sem storage, a sessão dura só enquanto a aba estiver aberta
  }
}

export function clearTokens() {
  accessToken = null;
  try {
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {}
}
