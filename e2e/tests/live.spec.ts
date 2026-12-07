import { expect, test } from '@playwright/test'
import {
  addMember,
  createPage,
  createUser,
  createWorkspace,
  openAs,
  patch,
  signIn,
} from '../support/app'

/*
 * Mudanças ao vivo: o que a Ana faz (pela API, como se fosse outra aba)
 * aparece na tela do Bruno sem recarregar, pelo canal de eventos.
 */

test('the tree follows changes made by someone else, with who did it', async ({
  browser,
}) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const bruno = await signIn(await createUser('Bruno Alves'))
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  await addMember(ana, workspace.id, bruno.user.email, 'editor')
  const overview = await createPage(ana, workspace.id, 'Visão geral', 0)
  const roadmap = await createPage(ana, workspace.id, 'Roadmap 2027', 1)

  const { page, close } = await openAs(
    browser,
    bruno,
    `/workspaces/${workspace.id}`,
  )
  const tree = page.locator('aside')
  await expect(tree.getByText('Roadmap 2027')).toBeVisible()

  // Criada: aparece com o "Criada por"
  await createPage(ana, workspace.id, 'Métricas de ativação', 2)
  const created = tree.locator('[title="Criada por Ana Ribeiro agora"]')
  await expect(created).toContainText('Métricas de ativação')

  // Renomeada
  await patch(ana, `/pages/${overview.id}`, { title: 'Visão geral 2027' })
  await expect(tree.getByText('Visão geral 2027')).toBeVisible()

  // Arquivada: sai da árvore; restaurada: volta
  await ana.api.delete(`/pages/${roadmap.id}`)
  await expect(tree.getByText('Roadmap 2027')).toHaveCount(0)
  await ana.api.post(`/pages/${roadmap.id}/restore`)
  await expect(
    tree.locator('[title="Restaurada por Ana Ribeiro agora"]'),
  ).toContainText('Roadmap 2027')

  // Workspace renomeado: barra lateral acompanha
  await patch(ana, `/workspaces/${workspace.id}`, { name: 'Atlas 2027' })
  await expect(tree).toContainText('Atlas 2027')

  await close()
})

test('members and the own role update live', async ({ browser }) => {
  const ana = await signIn(await createUser('Ana Ribeiro'))
  const bruno = await signIn(await createUser('Bruno Alves'))
  const carla = await createUser('Carla Dias')
  const workspace = await createWorkspace(ana, 'Produto Atlas')
  await addMember(ana, workspace.id, bruno.user.email, 'editor')

  const { page, close } = await openAs(
    browser,
    bruno,
    `/workspaces/${workspace.id}/members`,
  )
  await expect(page.locator('main')).toContainText('Ana Ribeiro')

  await addMember(ana, workspace.id, carla.email, 'viewer')
  await expect(page.locator('main')).toContainText('Ana adicionou agora')
  await expect(page.locator('main')).toContainText('Carla Dias')

  await ana.api.delete(`/workspaces/${workspace.id}/members/${carla.id}`)
  await expect(page.locator('main').getByText('Carla Dias')).toHaveCount(0)

  // O Bruno vira leitor: perde o "+" de nova página na hora
  const newPage = page.locator('aside button[aria-label="Nova página"]')
  await expect(newPage).toBeVisible()
  await patch(ana, `/workspaces/${workspace.id}/members/${bruno.user.id}`, {
    role: 'viewer',
  })
  await expect(newPage).toHaveCount(0)

  // Removido do workspace: a tela cai no "não encontrado"
  await ana.api.delete(`/workspaces/${workspace.id}/members/${bruno.user.id}`)
  await expect(page.getByText('Não encontramos isto')).toBeVisible()

  await close()
})
