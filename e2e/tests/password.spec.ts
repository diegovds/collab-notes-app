import { expect, test } from '@playwright/test'
import {
  createPage,
  createUser,
  createWorkspace,
  hydrated,
  openAs,
  pagePath,
  signIn,
  waitSynced,
} from '../support/app'
import { PASSWORD } from '../support/env'

test('changing the password signs out the other device right away', async ({
  browser,
}) => {
  const user = await createUser('Ana Ribeiro')
  const session = await signIn(user)
  const workspace = await createWorkspace(session, 'Produto Atlas')
  const page = await createPage(session, workspace.id, 'Planejamento Q1')

  // Dois "dispositivos": um com a página aberta, outro no Perfil
  const other = await openAs(
    browser,
    await signIn(user),
    pagePath(workspace.id, page.id),
  )
  await waitSynced(other.page)
  const here = await openAs(browser, session, '/profile')
  await expect(here.page.getByText('Aparência')).toBeVisible()
  await hydrated(here.page, 'main form')

  await here.page.getByLabel('Senha atual').fill(PASSWORD)
  await here.page.getByLabel('Nova senha').fill('nova-senha-456')
  await here.page.getByRole('button', { name: 'Trocar senha' }).click()
  await here.page
    .locator('dialog[open]')
    .getByRole('button', { name: 'Trocar e sair' })
    .click()

  for (const device of [here.page, other.page]) {
    await expect(device).toHaveURL(/\/sign-in\?reason=pwchanged$/)
    await expect(
      device.getByText('Senha alterada. Entre de novo.'),
    ).toBeVisible()
  }

  await here.close()
  await other.close()
})
