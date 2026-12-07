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

test('a reader link opens the page without an account, until revoked', async ({
  browser,
}) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  const page = await createPage(ana, workspace.id, 'Planejamento Q1')

  const owner = await openAs(browser, ana, pagePath(workspace.id, page.id))
  await waitSynced(owner.page)
  await editor(owner.page).click()
  await owner.page.keyboard.type('Conteúdo para quem tem o link.')
  await waitSynced(owner.page)

  // Cria o link (Leitor e sem validade são o padrão)
  await owner.page
    .locator('main header')
    .getByRole('button', { name: 'Compartilhar' })
    .click()
  const dialog = owner.page.locator('dialog[open]')
  await dialog.getByRole('button', { name: 'Criar link' }).click()
  const link = await dialog.getByLabel('Link de compartilhamento').inputValue()
  expect(link).toContain('/share/')

  // Quem não tem conta abre o link: lê, mas não edita
  const guestContext = await browser.newContext()
  const guest = await guestContext.newPage()
  await guest.goto(link)
  await waitSynced(guest)
  await expect(guest.locator('.bn-editor')).toContainText(
    'Conteúdo para quem tem o link.',
  )
  await expect(guest.locator('.bn-editor')).toHaveAttribute(
    'contenteditable',
    'false',
  )

  // Revogar corta o acesso de quem está com a página aberta, na hora
  await dialog.getByRole('button', { name: 'Revogar' }).first().click()
  await dialog.getByRole('button', { name: 'Revogar link' }).click()
  await expect(guest.getByText('Este link não está mais ativo')).toBeVisible()

  await guestContext.close()
  await owner.close()
})
