import { expect, test } from '@playwright/test'
import { createUser, openAs, signIn } from '../support/app'

test('the theme chosen in the profile applies and survives a reload', async ({
  browser,
}) => {
  const session = await signIn(await createUser('Ana Ribeiro'))
  // Sistema em modo claro: o padrão (Sistema) começa claro
  const { page, close } = await openAs(browser, session, '/profile', {
    colorScheme: 'light',
  })
  const html = page.locator('html')
  const themes = page.getByRole('radiogroup', { name: 'Tema' })
  await expect(themes.getByRole('radio', { name: 'Sistema' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await expect(html).toHaveAttribute('data-theme', 'light')

  await themes.getByRole('radio', { name: 'Escuro' }).click()
  await expect(html).toHaveAttribute('data-theme', 'dark')

  // Vem antes da primeira pintura: recarregar não volta para o claro
  await page.reload()
  await expect(html).toHaveAttribute('data-theme', 'dark')
  await expect(themes.getByRole('radio', { name: 'Escuro' })).toHaveAttribute(
    'aria-checked',
    'true',
  )

  // Sistema volta a seguir o modo do sistema
  await themes.getByRole('radio', { name: 'Sistema' }).click()
  await expect(html).toHaveAttribute('data-theme', 'light')

  await close()
})
