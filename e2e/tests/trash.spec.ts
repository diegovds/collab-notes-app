import { expect, test } from '@playwright/test'
import {
  createPage,
  createUser,
  createWorkspace,
  openAs,
  pagePath,
  signIn,
  waitSynced,
} from '../support/app'

test('archive a page, find it in the trash and restore it', async ({
  browser,
}) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  await createPage(ana, workspace.id, 'Visão geral', 0)
  const draft = await createPage(ana, workspace.id, 'Rascunho do trimestre', 1)

  const { page, close } = await openAs(
    browser,
    ana,
    pagePath(workspace.id, draft.id),
  )
  await waitSynced(page)
  const tree = page.locator('aside')
  await expect(tree.getByText('Rascunho do trimestre')).toBeVisible()

  await page.locator('main header').getByLabel('Mais ações').click()
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: 'Arquivar' })
    .click()
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: 'Arquivar' })
    .click()

  await expect(page.getByText('foi para a lixeira')).toBeVisible()
  await expect(tree.getByText('Rascunho do trimestre')).toHaveCount(0)

  await page.goto(`/workspaces/${workspace.id}/trash`)
  const main = page.locator('main')
  await expect(main.getByText('Rascunho do trimestre')).toBeVisible()
  await main.getByRole('button', { name: 'Restaurar' }).click()

  await expect(page.getByText('foi restaurada')).toBeVisible()
  await expect(tree.getByText('Rascunho do trimestre')).toBeVisible()

  await close()
})
