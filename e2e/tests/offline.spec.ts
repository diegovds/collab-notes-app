import { expect, test } from '@playwright/test'
import {
  addMember,
  connectionStatus,
  createPage,
  createUser,
  createWorkspace,
  editor,
  openAs,
  pagePath,
  signIn,
  waitSynced,
} from '../support/app'

test('without network the editor keeps working and syncs when it comes back', async ({
  browser,
}) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const bruno = await signIn(await createUser('Bruno Alves'))
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  await addMember(ana, workspace.id, bruno.user.email, 'editor')
  const page = await createPage(ana, workspace.id, 'Planejamento Q1')
  const url = pagePath(workspace.id, page.id)

  const a = await openAs(browser, ana, url)
  const b = await openAs(browser, bruno, url)
  await waitSynced(a.page)
  await waitSynced(b.page)

  await a.page.context().setOffline(true)
  await expect(connectionStatus(a.page)).toHaveText(
    'Sem conexão · edições serão enviadas quando voltar',
  )
  await editor(a.page).click()
  await a.page.keyboard.type('Escrito sem conexão.')
  await expect(editor(a.page)).toContainText('Escrito sem conexão.')
  await expect(editor(b.page)).not.toContainText('Escrito sem conexão.')

  await a.page.context().setOffline(false)
  await waitSynced(a.page)
  await expect(editor(b.page)).toContainText('Escrito sem conexão.')

  await a.close()
  await b.close()
})

test('signing out with edits that never reached the server asks first', async ({
  browser,
}) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  const page = await createPage(ana, workspace.id, 'Planejamento Q1')

  // O servidor do editor fora do alcance (o resto do app funciona): a
  // conexão nunca sincroniza, então o que ela escreve fica só no navegador
  const { page: tab, close } = await openAs(
    browser,
    ana,
    pagePath(workspace.id, page.id),
    { before: (context) => context.routeWebSocket(/\/collab\//, () => {}) },
  )
  await expect(editor(tab)).toBeVisible()
  await editor(tab).click()
  await tab.keyboard.type('Pendente da Ana.')
  await expect(editor(tab)).toContainText('Pendente da Ana.')

  const signOut = async () => {
    await tab.getByRole('button', { name: 'Conta' }).click()
    await tab.getByRole('menuitem', { name: 'Sair' }).click()
  }
  await signOut()
  const dialog = tab.locator('dialog[open]')
  await expect(dialog).toContainText('Se você sair agora, elas serão perdidas')

  // Cancelar: continua logada, na página, com o texto
  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(editor(tab)).toContainText('Pendente da Ana.')

  await signOut()
  await dialog.getByRole('button', { name: 'Sair mesmo assim' }).click()
  await expect(tab).toHaveURL(/\/sign-in$/)
  // As cópias offline e a marca de pendência foram apagadas
  await expect
    .poll(() =>
      tab.evaluate(async () => ({
        pending: localStorage.getItem('collab-notes:pending-pages'),
        databases: (await indexedDB.databases()).filter((d) =>
          d.name?.startsWith('collab-notes:page:'),
        ).length,
      })),
    )
    .toEqual({ pending: null, databases: 0 })

  await close()
})

test('"Salvando…" while typing, then "Sincronizado"', async ({ browser }) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  const page = await createPage(ana, workspace.id, 'Planejamento Q1')

  const { page: tab, close } = await openAs(
    browser,
    ana,
    pagePath(workspace.id, page.id),
  )
  await waitSynced(tab)
  await editor(tab).click()
  await tab.keyboard.type('Texto novo')
  // Fica pelo menos 0,8 s depois da última tecla, dá para ler
  await expect(connectionStatus(tab)).toHaveText('Salvando…')
  await waitSynced(tab)

  await close()
})
