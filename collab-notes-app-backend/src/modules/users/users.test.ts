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
  it('creates the user without exposing the password', async () => {
    const { response, email } = await register()

    expect(response.statusCode).toBe(201)
    const body = response.json()
    expect(body).toMatchObject({ name: 'Ana', email })
    expect(body).not.toHaveProperty('password')

    // A senha é gravada como hash, nunca em texto puro
    const [stored] = await db.select().from(users).where(eq(users.id, body.id))
    expect(stored.password).not.toBe('123456')
  })

  it('rejects a duplicate email with 409', async () => {
    const { email } = await register()
    const { response } = await register(email)

    expect(response.statusCode).toBe(409)
    expect(response.json()).toEqual({ message: 'Email já cadastrado' })
  })

  it('rejects an invalid body with 400', async () => {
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
  it('returns a token for valid credentials', async () => {
    const { email, password } = await register()
    const response = await login(email, password)

    expect(response.statusCode).toBe(200)
    expect(response.json().token).toEqual(expect.any(String))
  })

  it('rejects a wrong password with 401', async () => {
    const { email } = await register()
    const response = await login(email, 'senha-errada')

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ message: 'Email ou senha inválidos' })
  })

  it('rejects an unknown email with the same message', async () => {
    const response = await login(uniqueEmail(), '123456')

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ message: 'Email ou senha inválidos' })
  })
})

describe('GET /users', () => {
  it("returns the token owner's profile", async () => {
    const { user, headers } = await registerAndLogin()
    const response = await app.inject({ method: 'GET', url: '/users', headers })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual(user)
  })

  it('rejects a request without a token with 401', async () => {
    const response = await app.inject({ method: 'GET', url: '/users' })

    expect(response.statusCode).toBe(401)
  })

  it('rejects a collab ticket used as an access token', async () => {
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
  it('requires currentPassword and newPassword together', async () => {
    const { headers } = await registerAndLogin()
    const response = await app.inject({
      method: 'PATCH',
      url: '/users',
      headers,
      payload: { newPassword: 'abcdef' },
    })

    expect(response.statusCode).toBe(400)
  })

  it('rejects a wrong current password with 401', async () => {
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

  it('rejects an email that belongs to another user', async () => {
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

  it('updates name and password', async () => {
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
  it('deletes the account and the workspaces it owns', async () => {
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
