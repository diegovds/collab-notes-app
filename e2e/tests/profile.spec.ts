import { expect, test } from '@playwright/test'
import {
  addMember,
  createUser,
  createWorkspace,
  hydrated,
  openAs,
  signIn,
} from '../support/app'
import { PASSWORD } from '../support/env'

test('update the name in the profile', async ({ browser }) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  await createWorkspace(ana, 'Produto Atlas')
  const { page, close } = await openAs(browser, ana, '/profile')
  await expect(page.locator('main h1')).toHaveText('Ana Ribeiro')
  await hydrated(page, 'main form')

  await page.getByLabel('Nome', { exact: true }).fill('Ana Maria Ribeiro')
  await page.getByRole('button', { name: 'Salvar alterações' }).click()
  await expect(page.locator('main h1')).toHaveText('Ana Maria Ribeiro')
  // A barra lateral (menu da conta) acompanha
  await expect(page.locator('aside')).toContainText('Ana Maria Ribeiro')

  const me = await (await ana.api.get('/users')).json()
  expect(me.name).toBe('Ana Maria Ribeiro')

  await close()
})

test('delete the account choosing who becomes owner', async ({ browser }) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const bruno = await signIn(await createUser('Bruno Alves'))
  // Ana é a única owner e há outro membro: precisa escolher o novo owner
  const studio = await createWorkspace(ana, 'Estúdio')
  await addMember(ana, studio.id, bruno.user.email, 'editor')
  // Ana é a única integrante: o workspace é excluído junto
  const diary = await createWorkspace(ana, 'Diário pessoal')

  const { page, close } = await openAs(browser, ana, '/profile/delete')
  const deleteButton = page.getByRole('button', {
    name: 'Excluir conta',
    exact: true,
  })
  await expect(page.locator('#delete-account')).toBeVisible()
  await expect(page.locator('main')).toContainText('Diário pessoal')
  await expect(deleteButton).toBeDisabled()

  await page.getByRole('combobox', { name: 'Novo owner de Estúdio' }).click()
  await page.getByRole('option', { name: 'Bruno Alves · Editor' }).click()
  await expect(deleteButton).toBeDisabled() // ainda falta digitar EXCLUIR
  await page.locator('#delete-account').fill('EXCLUIR')
  await expect(deleteButton).toBeEnabled()
  await deleteButton.click()

  await expect(page).toHaveURL(/\/sign-in\?reason=deleted$/)
  await expect(page.getByText('Sua conta foi excluída.')).toBeVisible()

  // A conta não entra mais; o Bruno virou owner; o diário foi junto
  const login = await bruno.api.post('/users/login', {
    data: { email: ana.user.email, password: PASSWORD },
  })
  expect(login.status()).toBe(401)
  const workspaces = await (await bruno.api.get('/workspaces')).json()
  expect(workspaces).toContainEqual(
    expect.objectContaining({ id: studio.id, role: 'owner' }),
  )
  expect(workspaces.map((w: { id: string }) => w.id)).not.toContain(diary.id)

  await close()
})
