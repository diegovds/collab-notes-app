import { expect, test } from '@playwright/test'
import {
  createUser,
  createWorkspace,
  hydrated,
  openAs,
  signIn,
} from '../support/app'

test('the owner adds a member as editor and then removes them', async ({
  browser,
}) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const carla = await createUser('Carla Dias')
  const workspace = await createWorkspace(ana, 'Produto Atlas')

  const { page, close } = await openAs(
    browser,
    ana,
    `/workspaces/${workspace.id}/members`,
  )
  await expect(page.getByText('Adicionar membro')).toBeVisible()
  await hydrated(page, 'main form')

  await page.getByPlaceholder('email@empresa.com').fill(carla.email)
  await page.getByRole('combobox', { name: 'Papel' }).click()
  await page.getByRole('option', { name: 'Editor' }).click()
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click()

  await expect(
    page.getByText('Carla Dias foi adicionado como Editor'),
  ).toBeVisible()
  const row = page
    .locator('div')
    .filter({ hasText: carla.email })
    .filter({ has: page.getByRole('button', { name: 'Remover' }) })
    .last()
  await expect(row).toBeVisible()

  // A Carla já enxerga o workspace, com o papel escolhido
  const asCarla = await signIn(carla)
  const workspaces = await (await asCarla.api.get('/workspaces')).json()
  expect(workspaces).toContainEqual(
    expect.objectContaining({ id: workspace.id, role: 'editor' }),
  )

  await row.getByRole('button', { name: 'Remover' }).click()
  await page
    .locator('dialog[open]')
    .getByRole('button', { name: 'Remover' })
    .click()
  await expect(page.getByText(carla.email)).toHaveCount(0)

  await close()
})
