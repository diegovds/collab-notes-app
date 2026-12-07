import { expect, test } from '@playwright/test'
import {
  addMember,
  createUser,
  createWorkspace,
  hydrated,
  openAs,
  signIn,
} from '../support/app'

test('the owner renames the workspace and deletes it typing the name', async ({
  browser,
}) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  const other = await createWorkspace(ana, 'Estúdio')

  const { page, close } = await openAs(
    browser,
    ana,
    `/workspaces/${workspace.id}/settings`,
  )
  await expect(page.getByText('Excluir workspace').first()).toBeVisible()
  await hydrated(page, 'main form')

  const name = page.locator('main form input')
  await name.fill('')
  await page
    .locator('main form')
    .getByRole('button', { name: 'Salvar' })
    .click()
  await expect(page.getByText('Informe o nome do workspace')).toBeVisible()

  await name.fill('Atlas 2027')
  await page
    .locator('main form')
    .getByRole('button', { name: 'Salvar' })
    .click()
  await expect(page.getByText('Nome do workspace salvo')).toBeVisible()
  await expect(page.locator('aside')).toContainText('Atlas 2027')

  await page.getByRole('button', { name: 'Excluir workspace…' }).click()
  const dialog = page.locator('dialog[open]')
  const confirm = dialog.getByRole('button', { name: 'Excluir workspace' })
  await expect(confirm).toBeDisabled()
  await dialog.locator('#delete-confirmation').fill('Atlas')
  await expect(confirm).toBeDisabled()
  await dialog.locator('#delete-confirmation').fill('Atlas 2027')
  await expect(confirm).toBeEnabled()
  await confirm.click()

  // Vai para o outro workspace, sem passar pelo "não encontrado"
  await expect(page).toHaveURL(`/workspaces/${other.id}`)
  const workspaces = await (await ana.api.get('/workspaces')).json()
  expect(workspaces.map((w: { id: string }) => w.id)).not.toContain(
    workspace.id,
  )

  await close()
})

test('an editor has no settings: the link is hidden and the URL is not found', async ({
  browser,
}) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const bruno = await signIn(await createUser('Bruno Alves'))
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  await addMember(ana, workspace.id, bruno.user.email, 'editor')

  const { page, close } = await openAs(
    browser,
    bruno,
    `/workspaces/${workspace.id}`,
  )
  const nav = page.locator('aside nav')
  await expect(nav).toContainText('Membros')
  await expect(nav.getByText('Configurações')).toHaveCount(0)

  await page.goto(`/workspaces/${workspace.id}/settings`)
  await expect(page.getByText('Não encontramos isto')).toBeVisible()

  await close()
})
