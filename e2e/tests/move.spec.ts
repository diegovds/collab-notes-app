import { expect, test } from '@playwright/test'
import {
  createPage,
  createUser,
  createWorkspace,
  getPage,
  openAs,
  pagePath,
  signIn,
  waitSynced,
} from '../support/app'

test('"Mover para…" blocks the page and its subpages and moves into the chosen one', async ({
  browser,
}) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  const roadmap = await createPage(ana, workspace.id, 'Roadmap 2027', 0)
  const research = await createPage(ana, workspace.id, 'Pesquisas', 1)
  const q1 = await createPage(ana, workspace.id, 'Planejamento Q1', 0, {
    parentId: roadmap.id,
  })
  await createPage(ana, workspace.id, 'Riscos', 0, { parentId: q1.id })

  const { page, close } = await openAs(
    browser,
    ana,
    pagePath(workspace.id, q1.id),
  )
  await waitSynced(page)
  await page.locator('main header').getByLabel('Mais ações').click()
  await page.getByRole('menuitem', { name: 'Mover para…' }).click()

  const dialog = page.locator('dialog[open]')
  const target = (title: string) =>
    dialog
      .locator('ul[aria-label=Destinos] button')
      .filter({ has: page.getByText(title, { exact: true }) })
  // Destinos proibidos ficam marcados antes de tentar
  await expect(target('Planejamento Q1')).toBeDisabled()
  await expect(target('Riscos')).toBeDisabled()
  await expect(target('Roadmap 2027')).toContainText('Local atual')

  const confirm = dialog.getByRole('button', { name: /^Mover/ }).last()
  await expect(confirm).toBeDisabled()
  await target('Pesquisas').click()
  await expect(confirm).toHaveText('Mover para Pesquisas')
  await confirm.click()

  await expect(page.getByText('foi movida para')).toBeVisible()
  await expect(page.locator('main header')).toContainText('Pesquisas')
  await expect
    .poll(async () => (await getPage(ana, q1.id)).parentId)
    .toBe(research.id)

  await close()
})

test('drag a page onto another one in the tree to put it inside', async ({
  browser,
}) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  const overview = await createPage(ana, workspace.id, 'Visão geral', 0)
  const onboarding = await createPage(ana, workspace.id, 'Onboarding', 1)

  const { page, close } = await openAs(
    browser,
    ana,
    `/workspaces/${workspace.id}`,
  )
  const row = (title: string) =>
    page.locator('aside li > div').filter({ hasText: title }).first()
  await expect(row('Onboarding')).toBeVisible()

  // Soltar no meio da linha põe dentro dela
  await row('Onboarding').dragTo(row('Visão geral'))

  await expect
    .poll(async () => (await getPage(ana, onboarding.id)).parentId)
    .toBe(overview.id)

  await close()
})
