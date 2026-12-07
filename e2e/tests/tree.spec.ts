import { expect, type Page, test } from '@playwright/test'
import {
  createPage,
  createUser,
  createWorkspace,
  getPage,
  openAs,
  signIn,
} from '../support/app'

/* A árvore de páginas na barra lateral: renomear, subpágina e ícone. */

const openActions = async (page: Page, title: string) => {
  await page.locator(`aside button[aria-label="Ações de ${title}"]`).click()
  await expect(page.getByRole('menu')).toBeVisible()
}
const chooseAction = (page: Page, label: string) =>
  page.getByRole('menu').getByRole('menuitem', { name: label }).click()
const renameInput = (page: Page) => page.locator('aside li input')

test('rename a page from the tree: Enter saves, Esc cancels', async ({
  browser,
}) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  const roadmap = await createPage(ana, workspace.id, 'Roadmap 2027')
  const { page, close } = await openAs(
    browser,
    ana,
    `/workspaces/${workspace.id}`,
  )
  const tree = page.locator('aside')

  await openActions(page, 'Roadmap 2027')
  await chooseAction(page, 'Renomear')
  await expect(renameInput(page)).toBeFocused()
  await renameInput(page).fill('Roadmap 2028')
  await renameInput(page).press('Enter')
  await expect(tree.getByText('Roadmap 2028')).toBeVisible()
  await expect
    .poll(async () => (await getPage(ana, roadmap.id)).title)
    .toBe('Roadmap 2028')

  await openActions(page, 'Roadmap 2028')
  await chooseAction(page, 'Renomear')
  await renameInput(page).fill('Não salvar')
  await renameInput(page).press('Escape')
  await expect(renameInput(page)).toHaveCount(0)
  await expect(tree.getByText('Roadmap 2028')).toBeVisible()
  expect((await getPage(ana, roadmap.id)).title).toBe('Roadmap 2028')

  await close()
})

test('create a subpage and pick an icon from the tree', async ({ browser }) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  const roadmap = await createPage(ana, workspace.id, 'Roadmap 2027')
  const { page, close } = await openAs(
    browser,
    ana,
    `/workspaces/${workspace.id}`,
  )
  const tree = page.locator('aside')

  // O "+" da linha cria dentro dela e já abre o título para renomear
  await page
    .locator('aside button[aria-label="Nova subpágina em Roadmap 2027"]')
    .click()
  await expect(renameInput(page)).toHaveValue('Sem título')
  await renameInput(page).fill('Planejamento Q1')
  await renameInput(page).press('Enter')
  await expect(tree.getByText('Planejamento Q1')).toBeVisible()

  const pages = await (
    await ana.api.get(`/workspaces/${workspace.id}/pages`)
  ).json()
  const child = pages.find(
    (p: { title: string }) => p.title === 'Planejamento Q1',
  )
  expect(child?.parentId).toBe(roadmap.id)

  await openActions(page, 'Planejamento Q1')
  await chooseAction(page, 'Trocar ícone')
  await page.getByRole('menu').getByLabel('Usar 🚀').click()
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect.poll(async () => (await getPage(ana, child.id)).icon).toBe('🚀')

  await close()
})
