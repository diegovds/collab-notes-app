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

/* O Select e o calendário do app (não há <select> nem campo de data nativos). */

test('the role select works with the keyboard', async ({ browser }) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  const { page, close } = await openAs(
    browser,
    ana,
    `/workspaces/${workspace.id}/members`,
  )
  await hydrated(page, 'main form')
  const role = page.getByRole('combobox', { name: 'Papel' })
  await expect(role).toHaveText('Leitor')

  // Seta abre com o foco na lista; uma letra pula; Enter escolhe
  await role.focus()
  await page.keyboard.press('ArrowDown')
  const listbox = page.getByRole('listbox')
  await expect(listbox).toBeFocused()
  await page.keyboard.press('e')
  // A opção ativa muda no próximo render: espera antes do Enter
  const editorOption = listbox.getByRole('option', { name: 'Editor' })
  await expect(listbox).toHaveAttribute(
    'aria-activedescendant',
    (await editorOption.getAttribute('id')) ?? '',
  )
  await page.keyboard.press('Enter')
  await expect(role).toHaveText('Editor')
  await expect(role).toHaveAttribute('data-value', 'editor')
  await expect(role).toBeFocused()

  // Esc fecha sem mudar
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('listbox')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('listbox')).toBeHidden()
  await expect(role).toHaveText('Editor')

  await close()
})

test('the calendar picks an expiry date for a share link', async ({
  browser,
}) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  const page = await createPage(ana, workspace.id, 'Planejamento Q1')
  const { page: tab, close } = await openAs(
    browser,
    ana,
    pagePath(workspace.id, page.id),
  )
  await waitSynced(tab)
  await tab
    .locator('main header')
    .getByRole('button', { name: 'Compartilhar' })
    .click()
  const dialog = tab.locator('dialog[open]')
  await dialog.getByRole('radio', { name: 'Até uma data' }).click()

  const trigger = dialog.locator('button[aria-haspopup=dialog]')
  await expect(trigger).toHaveText('Escolher data')
  await trigger.click()
  const calendar = tab.getByRole('dialog', { name: 'Expira em' })

  // Abre com o foco em hoje; dias passados desligados
  const day = (offset: number) => {
    const d = new Date()
    d.setDate(d.getDate() + offset)
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  }
  await expect(calendar.locator(`[data-day="${day(0)}"]`)).toBeFocused()
  await expect(
    calendar.getByRole('button', { name: 'Mês anterior' }),
  ).toBeDisabled()

  // Seta para a direita (amanhã) e Enter: 18:00 por padrão. O foco muda no
  // quadro seguinte; espera chegar em amanhã, como a pessoa veria
  await tab.keyboard.press('ArrowRight')
  await expect(calendar.locator(`[data-day="${day(1)}"]`)).toBeFocused()
  await tab.keyboard.press('Enter')
  await expect(trigger).toHaveAttribute('data-value', `${day(1)}T18:00`)

  // Esc fecha só o calendário; o Compartilhar continua aberto
  await tab.keyboard.press('Escape')
  await expect(calendar).toBeHidden()
  await expect(dialog).toBeVisible()

  await dialog.getByRole('button', { name: 'Criar link' }).click()
  await expect(dialog).toContainText('Copie o link agora')
  const links = await (
    await ana.api.get(`/pages/${page.id}/share-links`)
  ).json()
  const expiresAt = new Date(links[0].expiresAt)
  // A API recebeu amanhã às 18:00, na hora local do navegador
  expect(
    await tab.evaluate((iso) => {
      const d = new Date(iso)
      return [d.getDate(), d.getHours(), d.getMinutes()]
    }, expiresAt.toISOString()),
  ).toEqual([Number(day(1).slice(8)), 18, 0])

  await close()
})
