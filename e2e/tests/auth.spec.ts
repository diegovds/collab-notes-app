import { expect, test } from '@playwright/test'
import {
  createUser,
  createWorkspace,
  hydrated,
  signIn,
  uniqueEmail,
} from '../support/app'
import { PASSWORD } from '../support/env'

test('sign up, create the first workspace and sign out', async ({ page }) => {
  await page.goto('/sign-up')
  await hydrated(page, 'form')
  await page.getByLabel('Nome').fill('Ana Ribeiro')
  await page.getByLabel('Email').fill(uniqueEmail())
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Criar conta' }).click()

  // Quem cria conta não passa pelo login: vai direto para a boas-vindas
  await expect(page).toHaveURL(/\/welcome$/)
  await expect(
    page.getByRole('heading', { name: 'Seu primeiro workspace' }),
  ).toBeVisible()

  await hydrated(page, 'form')
  await page.getByLabel('Nome do workspace').fill('Produto Atlas')
  await page.getByRole('button', { name: 'Criar workspace' }).click()
  await expect(page).toHaveURL(/\/workspaces\/[\w-]+$/)
  await expect(
    page.getByRole('heading', { level: 1, name: 'Produto Atlas' }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Conta' }).click()
  await page.getByRole('menuitem', { name: 'Sair' }).click()
  await expect(page).toHaveURL(/\/sign-in$/)
})

test('sign in: wrong password, then the right one opens the workspace', async ({
  page,
}) => {
  const user = await createUser('Bruno Alves')
  const workspace = await createWorkspace(await signIn(user), 'Estúdio')

  await page.goto('/sign-in')
  await hydrated(page, 'form')
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Senha', { exact: true }).fill('senha-errada')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByText('Email ou senha inválidos')).toBeVisible()

  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page).toHaveURL(`/workspaces/${workspace.id}`)
  await expect(
    page.getByRole('heading', { level: 1, name: 'Estúdio' }),
  ).toBeVisible()
})
