import { expect, test } from '@playwright/test'
import {
  createPage,
  createUser,
  createWorkspace,
  editor,
  openAs,
  pagePath,
  signIn,
  waitSynced,
} from '../support/app'

test('what is typed is saved on the server', async ({ browser }) => {
  const session = await signIn(await createUser('Ana Ribeiro'))
  const workspace = await createWorkspace(session, 'Produto Atlas')
  const page = await createPage(session, workspace.id, 'Planejamento Q1')
  const url = pagePath(workspace.id, page.id)

  const first = await openAs(browser, session, url)
  await waitSynced(first.page)
  await editor(first.page).click()
  await first.page.keyboard.type('Reduzir o onboarding de 9 para 4 minutos')
  await expect(editor(first.page)).toContainText('de 9 para 4 minutos')
  // "Salvando…" até a edição sair; depois, "Sincronizado"
  await waitSynced(first.page)
  await first.close()

  // Outro navegador, sem a cópia offline do primeiro: o texto vem do servidor
  const second = await openAs(browser, session, url)
  await waitSynced(second.page)
  await expect(editor(second.page)).toContainText(
    'Reduzir o onboarding de 9 para 4 minutos',
  )
  await second.close()
})
