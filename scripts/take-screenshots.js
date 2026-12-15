#!/usr/bin/env node
/**
 * Capturas de tela do Collab Notes para portfólio.
 *
 * Precisa da API e do front já rodando, com o seed aplicado:
 *   - API:   http://localhost:3333  (npm run db:seed no back-end; ele APAGA o banco)
 *   - Front: http://localhost:3000
 * Outros endereços: API_URL=... FRONTEND_URL=... node take-screenshots.js
 *
 * Uso:
 *   cd scripts
 *   npm install
 *   npx playwright install chromium
 *   npm run take                      # tema claro e escuro
 *   THEMES=dark npm run take          # só um tema
 *
 * Saída:
 *   portfolio-screenshots/<tema>/desktop/{public,user}/*.png
 *   portfolio-screenshots/<tema>/mobile/{public,user}/*.png   (composições de até 3 telas)
 * Cada execução apaga antes todas as capturas da pasta portfolio-screenshots,
 * de todos os temas (mesmo com THEMES=dark, as do tema claro somem).
 *
 * Efeito no banco: cria um link de compartilhamento de leitor no
 * "Planejamento Q1" para capturar a página pública e o revoga no fim.
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, request } from 'playwright'

// ─── Configuração ─────────────────────────────────────────────────────────
const API_URL = process.env.API_URL ?? 'http://localhost:3333'
const FRONTEND_URL = process.env.FRONTEND_URL ?? 'http://localhost:3000'
const THEMES = (process.env.THEMES ?? 'light,dark').split(',')
const OUTPUT_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'portfolio-screenshots',
)

// Contas do seed (collab-notes-app-backend/src/db/seed/data.ts)
const PASSWORD = 'senha123'
const ANA = 'ana@example.com' // owner, editora e leitora: vê todas as telas
const CARLOS = 'carlos@example.com' // sem workspace: tela de boas-vindas
// Editores do Produto Atlas: ficam na mesma página que a Ana, com o cursor
// num trecho do texto, para as capturas mostrarem a edição simultânea
const COLLABORATORS = [
  {
    email: 'marina@example.com',
    // Seleciona o trecho, como no hero da landing
    select: { text: 'Objetivo do trimestre', from: 'de 9 para 4 minutos' },
  },
  {
    email: 'rafael@example.com',
    // Cursor no fim da linha
    select: { text: 'Histórico de versões com prévia', atEnd: true },
  },
]
const WORKSPACE = 'Produto Atlas'
const PAGE = 'Planejamento Q1' // tem 30 versões no histórico

// Chaves do localStorage do front (src/lib)
const SESSION_KEY = 'collab-notes:session-expires-at'
const THEME_KEY = 'collab-notes:theme'
const LAST_WORKSPACE_KEY = 'collab-notes:last-workspace'

const VIEWPORTS = {
  desktop: { width: 1440, height: 900, isMobile: false },
  mobile: { width: 390, height: 844, isMobile: true },
}

// ─── API ──────────────────────────────────────────────────────────────────
/**
 * Entra pela API. A sessão fica nos cookies httpOnly (cn_access e
 * cn_refresh), guardados no storageState do Playwright; o front ainda
 * precisa da validade do acesso no localStorage, senão manda para o login.
 */
async function signIn(email) {
  const api = await request.newContext({ baseURL: API_URL })
  const res = await api.post('/users/login', {
    data: { email, password: PASSWORD },
  })
  if (!res.ok()) {
    throw new Error(`Login falhou para ${email} (${res.status()})`)
  }
  const { expiresAt } = await res.json()
  return { api, expiresAt, storageState: await api.storageState() }
}

async function getJson(api, url) {
  const res = await api.get(url)
  if (!res.ok()) throw new Error(`GET ${url} falhou (${res.status()})`)
  return res.json()
}

// ─── Telas ────────────────────────────────────────────────────────────────
/**
 * Cada tela diz como saber que terminou de carregar (`ready`, rodado com a
 * página do Playwright). Não dá para esperar a rede parar: o editor e o
 * canal de eventos deixam WebSockets abertos.
 */
// O indicador fica no cabeçalho da página (dentro do main) ou no da página
// pública (fora dele); no celular o texto fica oculto e só a bolinha
// aparece, por isso basta estar no documento
const synced = (page) =>
  page
    .locator('[role=status]', { hasText: 'Sincronizado' })
    .first()
    .waitFor({ state: 'attached' })

// Sincronizado e com o cursor de cada colaborador já desenhado no texto
const withCollaborators = async (page) => {
  await synced(page)
  await page
    .locator('.cn-cursor')
    .nth(COLLABORATORS.length - 1)
    .waitFor({ state: 'attached' })
}

function routes({ workspaceId, pageId, shareToken }) {
  const ws = `/workspaces/${workspaceId}`
  return [
    // Sem conta
    {
      name: '01-landing',
      label: 'Início',
      role: 'public',
      path: '/',
      ready: (p) => p.locator('h1').first().waitFor(),
    },
    {
      name: '02-cadastro',
      label: 'Criar conta',
      role: 'public',
      path: '/sign-up',
      ready: (p) => p.locator('form').waitFor(),
    },
    {
      name: '03-login',
      label: 'Entrar',
      role: 'public',
      path: '/sign-in',
      ready: (p) => p.locator('form').waitFor(),
    },
    {
      name: '04-link-publico',
      label: 'Link público',
      role: 'public',
      path: `/share/${shareToken}`,
      ready: withCollaborators,
    },
    {
      name: '05-link-invalido',
      label: 'Link inválido',
      role: 'public',
      path: '/share/link-que-nao-existe',
      ready: (p) => p.getByText('Link inválido').first().waitFor(),
    },
    // Com conta
    {
      name: '06-boas-vindas',
      label: 'Boas-vindas',
      role: 'user',
      user: CARLOS,
      path: '/welcome',
      ready: (p) => p.locator('form input').waitFor(),
    },
    {
      name: '07-workspace',
      label: 'Workspace',
      role: 'user',
      path: ws,
      ready: (p) => p.locator('main h1', { hasText: WORKSPACE }).waitFor(),
    },
    {
      name: '08-pagina',
      label: 'Página',
      role: 'user',
      path: `${ws}/pages/${pageId}`,
      ready: withCollaborators,
    },
    {
      name: '09-historico',
      label: 'Histórico',
      role: 'user',
      path: `${ws}/pages/${pageId}`,
      desktopOnly: true, // no celular, o histórico abre pelo menu ⋯
      ready: async (p) => {
        await withCollaborators(p)
        await p.locator('main header button', { hasText: 'Histórico' }).click()
        await p.locator('aside li, aside [aria-pressed]').first().waitFor()
      },
    },
    {
      name: '10-compartilhar',
      label: 'Compartilhar',
      role: 'user',
      path: `${ws}/pages/${pageId}`,
      desktopOnly: true, // no celular, abre pelo menu ⋯
      ready: async (p) => {
        await synced(p)
        await p
          .locator('main header button', { hasText: 'Compartilhar' })
          .click()
        await p.locator('dialog[open]').waitFor()
      },
    },
    {
      name: '11-membros',
      label: 'Membros',
      role: 'user',
      path: `${ws}/members`,
      ready: (p) => p.getByText('Adicionar membro').first().waitFor(),
    },
    {
      name: '12-lixeira',
      label: 'Lixeira',
      role: 'user',
      path: `${ws}/trash`,
      ready: (p) => p.getByText('Rascunhos antigos').first().waitFor(),
    },
    {
      name: '13-configuracoes',
      label: 'Configurações',
      role: 'user',
      path: `${ws}/settings`,
      ready: (p) => p.getByText('Excluir workspace').first().waitFor(),
    },
    {
      name: '14-perfil',
      label: 'Perfil',
      role: 'user',
      path: '/profile',
      ready: (p) => p.getByText('Aparência').first().waitFor(),
    },
    {
      name: '15-excluir-conta',
      label: 'Excluir conta',
      role: 'user',
      path: '/profile/delete',
      ready: (p) => p.locator('#delete-account').waitFor(),
    },
  ]
}

// Composições de celular: até 3 telas lado a lado, agrupadas por assunto.
// Toda tela capturada no celular precisa estar num grupo: as soltas são
// apagadas no fim
const MOBILE_GROUPS = [
  {
    name: '01-entrada',
    role: 'public',
    screens: ['01-landing', '03-login', '02-cadastro'],
  },
  {
    name: '02-link',
    role: 'public',
    screens: ['04-link-publico', '05-link-invalido'],
  },
  {
    name: '03-comecar',
    role: 'user',
    screens: ['06-boas-vindas', '07-workspace', '08-pagina'],
  },
  {
    name: '04-organizar',
    role: 'user',
    screens: ['11-membros', '12-lixeira', '13-configuracoes'],
  },
  {
    name: '05-conta',
    role: 'user',
    screens: ['14-perfil', '15-excluir-conta'],
  },
]

// ─── Composição de celular ────────────────────────────────────────────────
async function composeMobile(browser, theme, group, tempDir) {
  const screenW = 360
  const screenH = Math.round((screenW * 844) / 390)
  const gap = 36
  const padV = 44
  const totalW =
    group.screens.length * screenW + (group.screens.length - 1) * gap
  const padH = Math.max(0, (1440 - totalW) / 2)
  const canvasH = Math.max(900, padV * 2 + screenH + 42)
  const dark = theme === 'dark'

  const images = group.screens
    .map((screen, i) => {
      const src = `data:image/png;base64,${fs.readFileSync(path.join(tempDir, `${screen.name}.png`)).toString('base64')}`
      const x = padH + i * (screenW + gap)
      return `<div style="position:absolute;left:${x}px;top:${padV}px;width:${screenW}px">
        <img src="${src}" style="width:${screenW}px;height:${screenH}px;object-fit:cover;object-position:top;border-radius:14px;display:block;box-shadow:0 24px 64px rgba(0,0,0,${dark ? 0.6 : 0.18})">
        <div style="margin-top:14px;text-align:center;font:12px system-ui,sans-serif;color:${dark ? 'rgba(255,255,255,.45)' : 'rgba(20,30,30,.5)'};letter-spacing:.06em;text-transform:uppercase">${screen.label}</div>
      </div>`
    })
    .join('')

  // Fundos próximos aos do app (--side de cada tema)
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"></head>
<body style="margin:0;width:1440px;height:${canvasH}px;background:${dark ? '#151a1a' : '#f2f5f5'};position:relative;overflow:hidden">${images}</body></html>`

  const outDir = path.join(OUTPUT_DIR, theme, 'mobile', group.role)
  fs.mkdirSync(outDir, { recursive: true })
  const context = await browser.newContext({
    viewport: { width: 1440, height: canvasH },
  })
  const page = await context.newPage()
  await page.setContent(html, { waitUntil: 'load' })
  await page.screenshot({ path: path.join(outDir, `${group.name}.png`) })
  await context.close()
}

// ─── Captura de uma tela ──────────────────────────────────────────────────
async function capture(
  browser,
  { route, mode, theme, session, workspaceId, out },
) {
  const viewport = VIEWPORTS[mode]
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    isMobile: viewport.isMobile,
    hasTouch: viewport.isMobile,
    deviceScaleFactor: 2,
    locale: 'pt-BR',
    colorScheme: theme,
    storageState: session?.storageState,
  })
  // Antes de qualquer script do app: tema escolhido e, com conta, a sessão
  await context.addInitScript(
    ({ keys, theme, expiresAt, workspaceId }) => {
      localStorage.setItem(keys.theme, theme)
      if (expiresAt) {
        localStorage.setItem(
          keys.session,
          String(new Date(expiresAt).getTime()),
        )
        localStorage.setItem(keys.lastWorkspace, workspaceId)
      }
    },
    {
      keys: {
        theme: THEME_KEY,
        session: SESSION_KEY,
        lastWorkspace: LAST_WORKSPACE_KEY,
      },
      theme,
      expiresAt: session?.expiresAt,
      workspaceId,
    },
  )

  const page = await context.newPage()
  try {
    await page.goto(`${FRONTEND_URL}${route.path}`, { timeout: 45_000 })
    await route.ready(page)
    // Esconde o indicador do Next e o botão do React Query Devtools (dev)
    await page.addStyleTag({
      content:
        'nextjs-portal, .tsqd-parent-container { display: none !important; }',
    })
    await page.waitForTimeout(1200) // fontes, imagens e cursores assentam
    await page.screenshot({ path: out })
    return true
  } catch (error) {
    await page
      .screenshot({ path: out.replace('.png', '_erro.png') })
      .catch(() => {})
    throw error
  } finally {
    await context.close()
  }
}

// ─── Colaboradores ────────────────────────────────────────────────────────
/**
 * Abre a página com cada colaborador e põe o cursor dele num trecho do
 * texto. As abas ficam abertas durante todas as capturas: assim a Ana vê os
 * avatares no topo e os cursores com nome. Ninguém digita, então o
 * documento e o histórico não mudam.
 */
async function openCollaborators(browser, collaborators, url) {
  const contexts = []
  for (const { session, select } of collaborators) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      locale: 'pt-BR',
      storageState: session.storageState,
    })
    contexts.push(context)
    await context.addInitScript(
      ({ key, expiresAt }) =>
        localStorage.setItem(key, String(new Date(expiresAt).getTime())),
      { key: SESSION_KEY, expiresAt: session.expiresAt },
    )
    const page = await context.newPage()
    await page.goto(url, { timeout: 45_000 })
    await synced(page)
    // A seleção vira o cursor no awareness do Yjs (o editor precisa do foco)
    await page.evaluate(({ text, from, atEnd }) => {
      const block = [...document.querySelectorAll('.bn-inline-content')].find(
        (el) => el.textContent.includes(text),
      )
      if (!block) throw new Error(`Trecho não encontrado: ${text}`)
      const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
      let node = walker.nextNode()
      while (node && from && !node.textContent.includes(from)) {
        node = walker.nextNode()
      }
      if (!node) throw new Error(`Texto não encontrado: ${from ?? text}`)
      document.querySelector('.bn-editor[contenteditable]').focus()
      const range = document.createRange()
      if (atEnd) {
        range.setStart(node, node.textContent.length)
        range.collapse(true)
      } else {
        const start = node.textContent.indexOf(from)
        range.setStart(node, start)
        range.setEnd(node, start + from.length)
      }
      const selection = getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
    }, select)
  }
  return contexts
}

// ─── Principal ────────────────────────────────────────────────────────────
async function main() {
  console.log('\nCapturas de tela do Collab Notes\n')

  console.log('Entrando e buscando os dados do seed...')
  let ana
  let carlos
  const collaborators = []
  let workspaceId
  let pageId
  let shareLink
  try {
    ana = await signIn(ANA)
    carlos = await signIn(CARLOS)
    for (const collaborator of COLLABORATORS) {
      collaborators.push({
        ...collaborator,
        session: await signIn(collaborator.email),
      })
    }
    const workspaces = await getJson(ana.api, '/workspaces')
    const workspace = workspaces.find((w) => w.name === WORKSPACE)
    if (!workspace) throw new Error(`Workspace "${WORKSPACE}" não encontrado`)
    workspaceId = workspace.id
    const pages = await getJson(ana.api, `/workspaces/${workspaceId}/pages`)
    const page = pages.find((p) => p.title === PAGE)
    if (!page) throw new Error(`Página "${PAGE}" não encontrada`)
    pageId = page.id
    // O token de um link só existe na criação: cria um agora e revoga no fim
    const res = await ana.api.post(`/pages/${pageId}/share-links`, {
      data: { role: 'viewer' },
    })
    if (!res.ok()) throw new Error(`Criar link falhou (${res.status()})`)
    shareLink = await res.json()
    console.log(`  ok  ${WORKSPACE} / ${PAGE}\n`)
  } catch (error) {
    console.error(`\nErro: ${error.message}`)
    console.error(
      'Confira se a API e o front estão rodando e se o seed foi aplicado.',
    )
    process.exit(1)
  }

  // Começa do zero: apaga todas as capturas anteriores (de todos os temas),
  // para não sobrar imagem de uma tela ou composição que mudou de nome.
  // Só depois do login, dos dados e de abrir o navegador: se a API não
  // responder ou o Chromium não estiver instalado, nada é apagado
  const list = routes({ workspaceId, pageId, shareToken: shareLink.token })
  const browser = await chromium.launch({ headless: true })
  fs.rmSync(OUTPUT_DIR, { recursive: true, force: true })
  let ok = 0
  let failed = 0

  try {
    console.log('Abrindo a página com os colaboradores...')
    await openCollaborators(
      browser,
      collaborators,
      `${FRONTEND_URL}/workspaces/${workspaceId}/pages/${pageId}`,
    )
    console.log(
      `  ok  ${COLLABORATORS.map((c) => c.email.split('@')[0]).join(' e ')} na página\n`,
    )

    for (const theme of THEMES) {
      const tempDir = path.join(OUTPUT_DIR, theme, '_temp_mobile')
      fs.mkdirSync(tempDir, { recursive: true })
      console.log(`── Tema ${theme}: telas ──`)

      for (const route of list) {
        const session =
          route.role === 'public' ? null : route.user === CARLOS ? carlos : ana
        for (const mode of ['desktop', 'mobile']) {
          if (mode === 'mobile' && route.desktopOnly) continue
          const dir =
            mode === 'desktop'
              ? path.join(OUTPUT_DIR, theme, 'desktop', route.role)
              : tempDir
          fs.mkdirSync(dir, { recursive: true })
          try {
            await capture(browser, {
              route,
              mode,
              theme,
              session,
              workspaceId,
              out: path.join(dir, `${route.name}.png`),
            })
            ok++
            console.log(
              `  ok    [${mode.padEnd(7)}] ${route.role.padEnd(6)} ${route.name}`,
            )
          } catch (error) {
            failed++
            console.error(
              `  erro  [${mode.padEnd(7)}] ${route.name}: ${error.message.split('\n')[0]}`,
            )
          }
        }
      }

      console.log(`── Tema ${theme}: composições de celular ──`)
      for (const group of MOBILE_GROUPS) {
        const screens = group.screens
          .map((name) => list.find((r) => r.name === name))
          .filter(
            (r) => r && fs.existsSync(path.join(tempDir, `${r.name}.png`)),
          )
        if (screens.length === 0) {
          console.log(`  aviso ${group.name}: nenhuma tela disponível`)
          continue
        }
        await composeMobile(browser, theme, { ...group, screens }, tempDir)
        console.log(
          `  ok    ${group.role.padEnd(6)} ${group.name} (${screens.length} telas)`,
        )
      }
      fs.rmSync(tempDir, { recursive: true, force: true })
    }
  } finally {
    await browser.close()
    // Revoga o link criado para a captura e encerra as sessões
    if (shareLink)
      await ana.api.delete(`/share-links/${shareLink.id}`).catch(() => {})
    for (const session of [
      ana,
      carlos,
      ...collaborators.map((c) => c.session),
    ]) {
      await session?.api.post('/users/logout').catch(() => {})
      await session?.api.dispose()
    }
  }

  console.log(
    `\n${failed === 0 ? 'Concluído' : 'Concluído com erros'}: ${ok} capturas, ${failed} erro(s)`,
  )
  console.log(`${OUTPUT_DIR}\n`)
  process.exit(failed > 0 ? 1 : 0)
}

main().catch((error) => {
  console.error('\nErro fatal:', error)
  process.exit(1)
})
