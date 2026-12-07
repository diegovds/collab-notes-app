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
import { addVersions, deleteVersion } from '../support/db'

test('version history: list, load more, read-only preview and restore as a copy', async ({
  browser,
}) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  const roadmap = await createPage(ana, workspace.id, 'Roadmap 2027', 0)
  const q1 = await createPage(ana, workspace.id, 'Planejamento Q1', 0, {
    parentId: roadmap.id,
  })
  addVersions(q1.id, 30)

  const { page, close } = await openAs(
    browser,
    ana,
    pagePath(workspace.id, q1.id),
  )
  await waitSynced(page)
  await page
    .locator('main header')
    .getByRole('button', { name: 'Histórico' })
    .click()

  const panel = page.locator('aside[aria-label="Histórico de versões"]')
  const versions = panel.locator('button[aria-pressed]')
  // De 20 em 20, agrupadas por dia, a partir de hoje
  await expect(versions).toHaveCount(20)
  await expect(panel).toContainText('Hoje')
  await panel.getByRole('button', { name: 'Carregar mais' }).click()
  await expect(versions).toHaveCount(30)
  await expect(
    panel.getByRole('button', { name: 'Carregar mais' }),
  ).toHaveCount(0)

  // Prévia: o conteúdo daquela versão, só para ler
  await versions.nth(5).click()
  const preview = page.locator('main .bn-editor')
  await expect(preview).toContainText('Versão 25')
  await expect(preview).toHaveAttribute('contenteditable', 'false')

  await page.getByRole('button', { name: 'Restaurar como cópia' }).click()
  const dialog = page.locator('dialog[open]')
  await expect(dialog).toContainText('Planejamento Q1 (restaurada)')
  await expect(dialog).toContainText('Roadmap 2027')
  await dialog.getByRole('button', { name: 'Criar cópia' }).click()

  await expect(
    page.locator('aside').getByText('Planejamento Q1 (restaurada)'),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Abrir cópia' }).click()
  await expect(page.locator('main .bn-editor')).toContainText('Versão 25')

  await close()
})

test('a version that disappeared is dropped from the list with a notice', async ({
  browser,
}) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  const q1 = await createPage(ana, workspace.id, 'Planejamento Q1')
  const ids = addVersions(q1.id, 3)

  const { page, close } = await openAs(
    browser,
    ana,
    pagePath(workspace.id, q1.id),
  )
  await waitSynced(page)
  await page
    .locator('main header')
    .getByRole('button', { name: 'Histórico' })
    .click()
  const versions = page
    .locator('aside[aria-label="Histórico de versões"]')
    .locator('button[aria-pressed]')
  await expect(versions).toHaveCount(3)

  // Apagada pela retenção (ou por outra pessoa) depois de a lista carregar
  deleteVersion(ids[1])
  await versions.nth(1).click()
  await expect(
    page.getByText('Esta versão não está mais disponível'),
  ).toBeVisible()
  await expect(versions).toHaveCount(2)

  await close()
})
