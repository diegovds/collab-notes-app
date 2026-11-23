import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildApp } from '../../app.js'
import { db } from '../../db/client.js'
import { users, workspaces } from '../../db/schema/index.js'

const app = buildApp()

function uniqueEmail() {
  return `user-${randomUUID()}@teste.com`
}

async function register(email = uniqueEmail(), password = '123456') {
  const response = await app.inject({
    method: 'POST',
    url: '/users',
    payload: { name: 'Ana', email, password },
  })
  return { response, email, password }
}

async function login(email: string, password: string) {
  return app.inject({
    method: 'POST',
    url: '/users/login',
    payload: { email, password },
  })
}

async function registerAndLogin() {
  const { response, email, password } = await register()
  const loginResponse = await login(email, password)
  return {
    user: response.json(),
    email,
    password,
    headers: { authorization: `Bearer ${loginResponse.json().token}` },
  }
}

beforeAll(async () => {
  await app.ready()
})

afterAll(async () => {
  await app.close()
})

describe('POST /users', () => {
  it('cria o usuário sem expor a senha', async () => {
    const { response, email } = await register()

    expect(response.statusCode).toBe(201)
    const body = response.json()
    expect(body).toMatchObject({ name: 'Ana', email })
    expect(body).not.toHaveProperty('password')

    // A senha é gravada como hash, nunca em texto puro
    const [stored] = await db.select().from(users).where(eq(users.id, body.id))
    expect(stored.password).not.toBe('123456')
  })

  it('recusa email duplicado com 409', async () => {
    const { email } = await register()
    const { response } = await register(email)

    expect(response.statusCode).toBe(409)
    expect(response.json()).toEqual({ message: 'Email já cadastrado' })
  })

  it('recusa body inválido com 400', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/users',
      payload: { name: 'A', email: 'nao-e-email', password: '1' },
    })

    expect(response.statusCode).toBe(400)
    expect(response.json().message).toBe('Dados inválidos')
  })
})

describe('POST /users/login', () => {
  it('retorna um token com credenciais corretas', async () => {
    const { email, password } = await register()
    const response = await login(email, password)

    expect(response.statusCode).toBe(200)
    expect(response.json().token).toEqual(expect.any(String))
  })

  it('recusa senha errada com 401', async () => {
    const { email } = await register()
    const response = await login(email, 'senha-errada')

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ message: 'Email ou senha inválidos' })
  })

  it('recusa email inexistente com a mesma mensagem', async () => {
    const response = await login(uniqueEmail(), '123456')

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ message: 'Email ou senha inválidos' })
  })
})

describe('GET /users', () => {
  it('retorna o perfil do usuário do token', async () => {
    const { user, headers } = await registerAndLogin()
    const response = await app.inject({ method: 'GET', url: '/users', headers })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual(user)
  })

  it('recusa requisição sem token com 401', async () => {
    const response = await app.inject({ method: 'GET', url: '/users' })

    expect(response.statusCode).toBe(401)
  })

  it('recusa ticket de collab usado como token de acesso', async () => {
    const { user } = await registerAndLogin()
    const ticket = app.jwt.sign(
      { sub: user.id, typ: 'collab', pageId: randomUUID(), role: 'owner' },
      { expiresIn: '60s' },
    )
    const response = await app.inject({
      method: 'GET',
      url: '/users',
      headers: { authorization: `Bearer ${ticket}` },
    })

    expect(response.statusCode).toBe(401)
  })
})

describe('PATCH /users', () => {
  it('exige currentPassword e newPassword juntos', async () => {
    const { headers } = await registerAndLogin()
    const response = await app.inject({
      method: 'PATCH',
      url: '/users',
      headers,
      payload: { newPassword: 'abcdef' },
    })

    expect(response.statusCode).toBe(400)
  })

  it('recusa senha atual incorreta com 401', async () => {
    const { headers } = await registerAndLogin()
    const response = await app.inject({
      method: 'PATCH',
      url: '/users',
      headers,
      payload: { currentPassword: 'errada', newPassword: 'abcdef' },
    })

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ message: 'Senha atual incorreta' })
  })

  it('recusa email que já pertence a outro usuário', async () => {
    const { email: taken } = await register()
    const { headers } = await registerAndLogin()
    const response = await app.inject({
      method: 'PATCH',
      url: '/users',
      headers,
      payload: { email: taken },
    })

    expect(response.statusCode).toBe(409)
  })

  it('atualiza nome e senha', async () => {
    const { user, email, password, headers } = await registerAndLogin()
    const response = await app.inject({
      method: 'PATCH',
      url: '/users',
      headers,
      payload: {
        name: 'Ana Maria',
        currentPassword: password,
        newPassword: 'nova-senha',
      },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json().name).toBe('Ana Maria')
    expect(new Date(response.json().updatedAt).getTime()).toBeGreaterThan(
      new Date(user.updatedAt).getTime(),
    )

    expect((await login(email, password)).statusCode).toBe(401)
    expect((await login(email, 'nova-senha')).statusCode).toBe(200)
  })
})

describe('DELETE /users', () => {
  it('remove a conta e os workspaces dos quais é dono', async () => {
    const { user, headers } = await registerAndLogin()
    const [workspace] = await db
      .insert(workspaces)
      .values({ name: 'Meu workspace', ownerId: user.id })
      .returning()

    const response = await app.inject({
      method: 'DELETE',
      url: '/users',
      headers,
    })
    expect(response.statusCode).toBe(204)

    const profile = await app.inject({ method: 'GET', url: '/users', headers })
    expect(profile.statusCode).toBe(404)

    const remaining = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, workspace.id))
    expect(remaining).toHaveLength(0)
  })
})
