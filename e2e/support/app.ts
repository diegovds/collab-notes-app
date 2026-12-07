import {
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  expect,
  type Page,
  request,
} from '@playwright/test'
import { API_URL, PASSWORD } from './env'

/*
 * O que os testes precisam para montar a cena pela API (rápido e sem passar
 * pela interface) e abrir o app já logado.
 */

export type User = { id: string; name: string; email: string }

export type Session = {
  user: User
  api: APIRequestContext
  expiresAt: string
  storageState: Awaited<ReturnType<APIRequestContext['storageState']>>
}

const SESSION_KEY = 'collab-notes:session-expires-at'

/** Um email que nenhum outro teste usa (os testes rodam em paralelo). */
export function uniqueEmail(prefix = 'e2e') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@teste.com`
}

export async function createUser(name: string): Promise<User> {
  const api = await request.newContext({ baseURL: API_URL })
  const email = uniqueEmail()
  const res = await api.post('/users', {
    data: { name, email, password: PASSWORD },
  })
  expect(res.ok(), `criar ${email}`).toBe(true)
  const { id } = await res.json()
  await api.dispose()
  return { id, name, email }
}

/**
 * Entra pela API. A sessão fica nos cookies httpOnly (cn_access e
 * cn_refresh), no storageState; o front ainda precisa da validade do acesso
 * no localStorage, que `openAs` grava.
 */
export async function signIn(user: User): Promise<Session> {
  const api = await request.newContext({ baseURL: API_URL })
  const res = await api.post('/users/login', {
    data: { email: user.email, password: PASSWORD },
  })
  expect(res.ok(), `login de ${user.email}`).toBe(true)
  const { expiresAt } = await res.json()
  return { user, api, expiresAt, storageState: await api.storageState() }
}

async function post<T>(api: APIRequestContext, url: string, data: unknown) {
  const res = await api.post(url, { data })
  expect(res.ok(), `POST ${url}: ${res.status()}`).toBe(true)
  return (await res.json()) as T
}

export const createWorkspace = (session: Session, name: string) =>
  post<{ id: string; name: string }>(session.api, '/workspaces', { name })

export type PageRecord = {
  id: string
  title: string
  parentId: string | null
  icon: string | null
  position: number
  archivedAt: string | null
}

export const createPage = (
  session: Session,
  workspaceId: string,
  title: string,
  position = 0,
  extra: { parentId?: string; icon?: string } = {},
) =>
  post<PageRecord>(session.api, `/workspaces/${workspaceId}/pages`, {
    title,
    position,
    ...extra,
  })

export async function getPage(session: Session, pageId: string) {
  const res = await session.api.get(`/pages/${pageId}`)
  expect(res.ok(), `GET /pages/${pageId}`).toBe(true)
  return (await res.json()) as PageRecord
}

export async function patch(session: Session, url: string, data: unknown) {
  const res = await session.api.patch(url, { data })
  expect(res.ok(), `PATCH ${url}: ${res.status()}`).toBe(true)
  return res.json()
}

export const createShareLink = (
  session: Session,
  pageId: string,
  role: 'viewer' | 'editor',
) =>
  post<{ id: string; token: string }>(
    session.api,
    `/pages/${pageId}/share-links`,
    { role },
  )

export const addMember = (
  session: Session,
  workspaceId: string,
  email: string,
  role: 'owner' | 'editor' | 'viewer',
) => post(session.api, `/workspaces/${workspaceId}/members`, { email, role })

export const pagePath = (workspaceId: string, pageId: string) =>
  `/workspaces/${workspaceId}/pages/${pageId}`

/**
 * Um navegador (contexto) já logado como a pessoa, aberto em `path`. Cada
 * chamada é um "dispositivo" separado, com cookies e localStorage próprios.
 */
export async function openAs(
  browser: Browser,
  session: Session,
  path: string,
  options: BrowserContextOptions & {
    /** Prepara o navegador antes de abrir a página (ex.: bloquear rotas) */
    before?: (context: BrowserContext) => Promise<void>
  } = {},
): Promise<{ page: Page; close: () => Promise<void> }> {
  const { before, ...contextOptions } = options
  const context = await browser.newContext({
    ...contextOptions,
    storageState: session.storageState,
  })
  await before?.(context)
  await context.addInitScript(
    ({ key, expiresAt }) => {
      // Só na primeira carga: depois, o próprio app cuida da marca (e um
      // logout ou troca de senha precisa conseguir apagá-la)
      if (sessionStorage.getItem('e2e-session-set')) return
      sessionStorage.setItem('e2e-session-set', '1')
      localStorage.setItem(key, String(new Date(expiresAt).getTime()))
    },
    { key: SESSION_KEY, expiresAt: session.expiresAt },
  )
  const page = await context.newPage()
  await page.goto(path)
  return { page, close: () => context.close() }
}

/**
 * Espera o React assumir o elemento. Antes disso, um clique num botão de
 * formulário faria o envio nativo do navegador, e não o do app.
 */
export async function hydrated(page: Page, selector: string) {
  await page.waitForFunction((sel) => {
    const el = document.querySelector(sel)
    return !!el && Object.keys(el).some((key) => key.startsWith('__react'))
  }, selector)
}

/** O indicador de conexão da página aberta. */
export const connectionStatus = (page: Page) =>
  page
    .locator('[role=status]')
    .filter({
      hasText: /Sincronizado|Salvando|Conectando|Sem conexão|Reconectando/,
    })
    .first()

/** O editor do BlockNote, quando permite editar. */
export const editor = (page: Page) =>
  page.locator('.bn-editor[contenteditable="true"]')

/** Espera a página sincronizar com o servidor. */
export async function waitSynced(page: Page) {
  await expect(connectionStatus(page)).toHaveText('Sincronizado')
}
