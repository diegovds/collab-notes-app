import { expect, test } from '@playwright/test'
import {
  createPage,
  createShareLink,
  createUser,
  createWorkspace,
  editor,
  openAs,
  pagePath,
  signIn,
  waitSynced,
} from '../support/app'

test('a guest with an editor link edits, picks a nickname and loses access when the page is archived', async ({
  browser,
}) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  const page = await createPage(ana, workspace.id, 'Planejamento Q1')
  const { token } = await createShareLink(ana, page.id, 'editor')

  const owner = await openAs(browser, ana, pagePath(workspace.id, page.id))
  await waitSynced(owner.page)

  const guestContext = await browser.newContext()
  const guest = await guestContext.newPage()
  await guest.goto(`/share/${token}`)
  await waitSynced(guest)
  const header = guest.locator('header').first()
  await expect(header).toContainText('Planejamento Q1')
  await expect(header).toContainText('Editor')
  await expect(header).toContainText('Convidado')
  // Sem árvore nem navegação do workspace
  await expect(guest.locator('aside')).toHaveCount(0)

  // O convidado escreve, a Ana vê, com o cursor "Convidado"
  await editor(guest).click()
  await guest.keyboard.type('Escrito pelo convidado.')
  await expect(editor(owner.page)).toContainText('Escrito pelo convidado.')
  await expect(
    owner.page.locator('.cn-cursor__label', { hasText: 'Convidado' }),
  ).toBeAttached()

  // Apelido: a Ana passa a ver "Lia · Convidado"
  await header.locator('button[aria-haspopup=dialog]').click()
  const nickname = guest.locator('form[aria-label=Apelido]')
  await nickname.getByPlaceholder('Seu apelido').fill('Lia')
  await nickname.getByRole('button', { name: 'Salvar' }).click()
  await expect(header).toContainText('Lia')
  await expect(
    owner.page.locator('main header [title="Lia · Convidado"]'),
  ).toBeAttached()

  // Página na lixeira não abre por link: quem está nela perde o acesso
  await ana.api.delete(`/pages/${page.id}`)
  await expect(guest.getByText('Este link não está mais ativo')).toBeVisible()
  await expect(guest.locator('.bn-editor')).toHaveAttribute(
    'contenteditable',
    'false',
  )

  await guestContext.close()
  await owner.close()
})

test('an invalid link shows one message, without the reason', async ({
  page,
}) => {
  await page.goto('/share/link-que-nao-existe')
  await expect(page.getByText('Link inválido ou expirado')).toBeVisible()
})
