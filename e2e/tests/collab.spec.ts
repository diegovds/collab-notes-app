import { expect, test } from '@playwright/test'
import {
  addMember,
  createPage,
  createUser,
  createWorkspace,
  editor,
  openAs,
  pagePath,
  signIn,
  waitSynced,
} from '../support/app'

test('two people edit the same page at the same time', async ({ browser }) => {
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

  // O que a Ana escreve aparece para o Bruno, sem recarregar
  await editor(a.page).click()
  await a.page.keyboard.type('Escrito pela Ana.')
  await expect(editor(b.page)).toContainText('Escrito pela Ana.')

  // O Bruno vê o cursor da Ana, com o nome dela
  await expect(
    b.page.locator('.cn-cursor__label', { hasText: 'Ana Ribeiro' }),
  ).toBeAttached()

  // E o contrário: o Bruno escreve no fim, a Ana vê
  await editor(b.page).click()
  await b.page.keyboard.press('Control+End')
  await b.page.keyboard.press('Enter')
  await b.page.keyboard.type('Completado pelo Bruno.')
  await expect(editor(a.page)).toContainText('Completado pelo Bruno.')
  await expect(editor(a.page)).toContainText('Escrito pela Ana.')

  await a.close()
  await b.close()
})
