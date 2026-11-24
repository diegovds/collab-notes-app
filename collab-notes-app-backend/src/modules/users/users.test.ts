import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildApp } from '../../app.js'
import { db } from '../../db/client.js'
import { refreshTokens, users, workspaces } from '../../db/schema/index.js'
import { hashPassword } from '../../lib/hash.js'
import { generateToken, hashToken } from '../../lib/token.js'
import { cleanupExpiredRefreshTokens } from './users.service.js'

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
  const { token, refreshToken } = loginResponse.json()
  return {
    user: response.json(),
    email,
    password,
    refreshToken: refreshToken as string,
    headers: { authorization: `Bearer ${token}` },
  }
}

function refresh(refreshToken: string) {
  return app.inject({
    method: 'POST',
    url: '/users/refresh',
    payload: { refreshToken },
  })
}

function logout(refreshToken: string) {
  return app.inject({
    method: 'POST',
    url: '/users/logout',
    payload: { refreshToken },
  })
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

  it('stores the email in lowercase', async () => {
    const email = `Ana-${randomUUID()}@Teste.COM`
    const { response } = await register(email)

    expect(response.statusCode).toBe(201)
    expect(response.json().email).toBe(email.toLowerCase())
  })

  it('treats emails that differ only in case as duplicates', async () => {
    const { email } = await register()
    const { response } = await register(email.toUpperCase())

    expect(response.statusCode).toBe(409)
  })

  it('rejects a non-lowercase email at the database level', async () => {
    await expect(
      db
        .insert(users)
        .values({ name: 'Ana', email: 'Ana@Teste.com', password: 'x' }),
    ).rejects.toThrow()
  })

  it('rejects a name longer than the column (120) with 400, not 500', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/users',
      payload: {
        name: 'a'.repeat(121),
        email: uniqueEmail(),
        password: '123456',
      },
    })

    expect(response.statusCode).toBe(400)
  })

  it('accepts a name with exactly 120 characters', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/users',
      payload: {
        name: 'a'.repeat(120),
        email: uniqueEmail(),
        password: '123456',
      },
    })

    expect(response.statusCode).toBe(201)
  })

  it('rejects an email longer than the column (255) with 400, not 500', async () => {
    const email = `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(60)}.com`
    expect(email.length).toBeGreaterThan(255)

    const response = await app.inject({
      method: 'POST',
      url: '/users',
      payload: { name: 'Ana', email, password: '123456' },
    })

    expect(response.statusCode).toBe(400)
  })

  it('accepts a password with exactly 72 bytes', async () => {
    const { response } = await register(uniqueEmail(), 'a'.repeat(72))

    expect(response.statusCode).toBe(201)
  })

  it('rejects a password longer than the 72 bytes bcrypt uses', async () => {
    const { response } = await register(uniqueEmail(), 'a'.repeat(73))

    expect(response.statusCode).toBe(400)
  })

  it('counts bytes, not characters, in the password limit', async () => {
    // 20 emojis: 40 unidades UTF-16 (passa no max de caracteres), 80 bytes
    const password = '🔒'.repeat(20)
    expect(password.length).toBeLessThan(72)

    const { response } = await register(uniqueEmail(), password)

    expect(response.statusCode).toBe(400)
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
  it('returns an access token and a refresh token for valid credentials', async () => {
    const { email, password } = await register()
    const response = await login(email, password)

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({
      token: expect.any(String),
      refreshToken: expect.any(String),
    })
  })

  it('issues a 15-minute access token', async () => {
    const { email, password } = await register()
    const { token } = (await login(email, password)).json()
    const payload = app.jwt.decode<{ iat: number; exp: number }>(token)

    expect(payload).not.toBeNull()
    expect((payload?.exp ?? 0) - (payload?.iat ?? 0)).toBe(15 * 60)
  })

  it('stores only the hash of the refresh token', async () => {
    const { user, refreshToken } = await registerAndLogin()
    const [stored] = await db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.userId, user.id))

    expect(stored.tokenHash).toBe(hashToken(refreshToken))
    expect(stored.tokenHash).not.toBe(refreshToken)
  })

  it('logs in regardless of the email case', async () => {
    const { email, password } = await register()

    const response = await login(email.toUpperCase(), password)

    expect(response.statusCode).toBe(200)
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

  it('rejects a new password longer than 72 bytes with 400', async () => {
    const { password, headers } = await registerAndLogin()
    const response = await app.inject({
      method: 'PATCH',
      url: '/users',
      headers,
      payload: { currentPassword: password, newPassword: 'a'.repeat(73) },
    })

    expect(response.statusCode).toBe(400)
  })

  it('still logs in with a password longer than 72 bytes', async () => {
    // Conta criada antes da regra (direto no banco): o login não pode trancar
    const email = uniqueEmail()
    const long = 'a'.repeat(100)
    await db
      .insert(users)
      .values({ name: 'Ana', email, password: await hashPassword(long) })

    const response = await login(email, long)

    expect(response.statusCode).toBe(200)
  })

  it('rejects a name longer than 120 characters with 400', async () => {
    const { headers } = await registerAndLogin()
    const response = await app.inject({
      method: 'PATCH',
      url: '/users',
      headers,
      payload: { name: 'a'.repeat(121) },
    })

    expect(response.statusCode).toBe(400)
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

  it('revokes every refresh token when the password changes', async () => {
    const { email, password, refreshToken, headers } = await registerAndLogin()
    const otherDevice = (await login(email, password)).json().refreshToken

    await app.inject({
      method: 'PATCH',
      url: '/users',
      headers,
      payload: { currentPassword: password, newPassword: 'nova-senha' },
    })

    expect((await refresh(refreshToken)).statusCode).toBe(401)
    expect((await refresh(otherDevice)).statusCode).toBe(401)
  })

  it('keeps refresh tokens when only the name changes', async () => {
    const { refreshToken, headers } = await registerAndLogin()

    await app.inject({
      method: 'PATCH',
      url: '/users',
      headers,
      payload: { name: 'Ana Maria' },
    })

    expect((await refresh(refreshToken)).statusCode).toBe(200)
  })
})

describe('POST /users/refresh', () => {
  it('exchanges a refresh token for a new working pair', async () => {
    const { user, refreshToken } = await registerAndLogin()
    const response = await refresh(refreshToken)

    expect(response.statusCode).toBe(200)
    const pair = response.json()
    expect(pair.refreshToken).not.toBe(refreshToken)

    const profile = await app.inject({
      method: 'GET',
      url: '/users',
      headers: { authorization: `Bearer ${pair.token}` },
    })
    expect(profile.json().id).toBe(user.id)
  })

  it('rotates: the old refresh token stops working', async () => {
    const { refreshToken } = await registerAndLogin()
    await refresh(refreshToken)

    const reuse = await refresh(refreshToken)
    expect(reuse.statusCode).toBe(401)
    expect(reuse.json()).toEqual({
      message: 'Refresh token inválido ou expirado',
    })
  })

  it('revokes every session when a used refresh token is replayed', async () => {
    const { refreshToken: stolen } = await registerAndLogin()
    const { refreshToken: legit } = (await refresh(stolen)).json()

    // O atacante tenta usar o token antigo: todas as sessões caem
    expect((await refresh(stolen)).statusCode).toBe(401)
    expect((await refresh(legit)).statusCode).toBe(401)
  })

  it('accepts only one of two concurrent refreshes with the same token', async () => {
    const { refreshToken } = await registerAndLogin()
    const responses = await Promise.all([
      refresh(refreshToken),
      refresh(refreshToken),
    ])

    const statuses = responses.map((r) => r.statusCode).sort()
    expect(statuses).toEqual([200, 401])
  })

  it('rejects an expired refresh token', async () => {
    const { user } = await registerAndLogin()
    const expired = generateToken()
    await db.insert(refreshTokens).values({
      userId: user.id,
      tokenHash: hashToken(expired),
      expiresAt: new Date(Date.now() - 1000),
    })

    expect((await refresh(expired)).statusCode).toBe(401)
  })

  it('rejects an unknown refresh token', async () => {
    expect((await refresh(generateToken())).statusCode).toBe(401)
  })

  it('rejects an access token used as a refresh token', async () => {
    const { headers } = await registerAndLogin()
    const accessToken = headers.authorization.replace('Bearer ', '')

    expect((await refresh(accessToken)).statusCode).toBe(401)
  })
})

describe('expired refresh token cleanup', () => {
  it('deletes only expired rows, keeping revoked ones still needed for reuse detection', async () => {
    const { user } = await registerAndLogin()
    const hour = 60 * 60 * 1000
    const [expired, revokedButValid] = await db
      .insert(refreshTokens)
      .values([
        {
          userId: user.id,
          tokenHash: hashToken(generateToken()),
          expiresAt: new Date(Date.now() - hour),
        },
        {
          userId: user.id,
          tokenHash: hashToken(generateToken()),
          expiresAt: new Date(Date.now() + hour),
          revokedAt: new Date(),
        },
      ])
      .returning()

    expect(await cleanupExpiredRefreshTokens()).toBeGreaterThanOrEqual(1)

    const remaining = await db
      .select({ id: refreshTokens.id })
      .from(refreshTokens)
      .where(eq(refreshTokens.userId, user.id))
    const ids = remaining.map((row) => row.id)
    expect(ids).not.toContain(expired.id)
    expect(ids).toContain(revokedButValid.id)
    expect(ids).toHaveLength(2) // o do login + o revogado ainda válido
  })
})

describe('POST /users/logout', () => {
  it('revokes the refresh token', async () => {
    const { refreshToken } = await registerAndLogin()

    expect((await logout(refreshToken)).statusCode).toBe(204)
    expect((await refresh(refreshToken)).statusCode).toBe(401)
  })

  it('keeps the other sessions alive', async () => {
    const { email, password, refreshToken } = await registerAndLogin()
    const otherDevice = (await login(email, password)).json().refreshToken

    await logout(refreshToken)
    expect((await refresh(otherDevice)).statusCode).toBe(200)
  })

  it('is idempotent', async () => {
    const { refreshToken } = await registerAndLogin()

    expect((await logout(refreshToken)).statusCode).toBe(204)
    expect((await logout(refreshToken)).statusCode).toBe(204)
    expect((await logout(generateToken())).statusCode).toBe(204)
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
