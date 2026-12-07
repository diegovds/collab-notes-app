import { expect, type Page, test } from '@playwright/test'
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

/** Quem aparece nos avatares do topo ("Na página agora"). */
const avatars = (page: Page) =>
  page.locator('main header [title="Na página agora"] [title]')

test('who is on the page: avatars, named cursor and leaving', async ({
  browser,
}) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const bruno = await signIn(await createUser('Bruno Alves'))
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  await addMember(ana, workspace.id, bruno.user.email, 'editor')
  const page = await createPage(ana, workspace.id, 'Planejamento Q1')
  const url = pagePath(workspace.id, page.id)

  const a = await openAs(browser, ana, url)
  await waitSynced(a.page)
  // Sozinha: ninguém no topo (ela não vê a si mesma)
  await expect(avatars(a.page)).toHaveCount(0)

  const b = await openAs(browser, bruno, url)
  await waitSynced(b.page)
  await expect(avatars(a.page)).toHaveCount(1)
  await expect(avatars(a.page).first()).toHaveAttribute('title', 'Bruno Alves')
  await expect(avatars(b.page).first()).toHaveAttribute('title', 'Ana Ribeiro')

  // Duas abas da Ana contam como uma pessoa só para o Bruno
  const a2 = await openAs(browser, ana, url)
  await waitSynced(a2.page)
  await expect(avatars(b.page)).toHaveCount(1)

  // O cursor do Bruno aparece para a Ana, com o nome; o dela não
  await editor(b.page).click()
  await b.page.keyboard.type('Oi')
  await expect(
    a.page.locator('.cn-cursor__label', { hasText: 'Bruno Alves' }),
  ).toBeAttached()
  await expect(
    a.page.locator('.cn-cursor__label', { hasText: 'Ana Ribeiro' }),
  ).toHaveCount(0)

  // O Bruno sai: some do topo e o cursor dele também
  await b.close()
  await expect(avatars(a.page)).toHaveCount(0, { timeout: 30_000 })
  await expect(a.page.locator('.cn-cursor')).toHaveCount(0)

  await a2.close()
  await a.close()
})
