import { randomUUID } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildApp } from '../../app.js'
import { db } from '../../db/client.js'
import {
  refreshTokens,
  users,
  workspaceMembers,
  workspaces,
} from '../../db/schema/index.js'
import type { WorkspaceRole } from '../../lib/access.js'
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

type InjectResponse = Awaited<ReturnType<typeof app.inject>>

// Os tokens chegam em cookies httpOnly (cn_access e cn_refresh)
function cookie(response: InjectResponse, name: string) {
  return response.cookies.find((c) => c.name === name)
}

function tokensFrom(response: InjectResponse) {
  return {
    token: cookie(response, 'cn_access')?.value as string,
    refreshToken: cookie(response, 'cn_refresh')?.value as string,
  }
}

async function registerAndLogin() {
  const { response, email, password } = await register()
  const { token, refreshToken } = tokensFrom(await login(email, password))
  return {
    user: response.json(),
    email,
    password,
    refreshToken,
    headers: { authorization: `Bearer ${token}` },
  }
}

function refresh(refreshToken?: string) {
  return app.inject({
    method: 'POST',
    url: '/users/refresh',
    cookies: refreshToken ? { cn_refresh: refreshToken } : {},
  })
}

function logout(refreshToken?: string) {
  return app.inject({
    method: 'POST',
    url: '/users/logout',
    cookies: refreshToken ? { cn_refresh: refreshToken } : {},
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
  it('sets both tokens as httpOnly cookies and never returns them in the body', async () => {
    const { email, password } = await register()
    const response = await login(email, password)

    expect(response.statusCode).toBe(200)
    // O corpo traz só quando o acesso vence: o JavaScript não vê token
    expect(Object.keys(response.json())).toEqual(['expiresAt'])
    expect(response.body).not.toContain(tokensFrom(response).token)

    const access = cookie(response, 'cn_access')
    expect(access).toMatchObject({
      httpOnly: true,
      sameSite: 'Lax',
      path: '/',
      maxAge: 15 * 60,
    })
    const refreshCookie = cookie(response, 'cn_refresh')
    expect(refreshCookie).toMatchObject({
      httpOnly: true,
      sameSite: 'Lax',
      path: '/users', // não vai para as outras rotas
      maxAge: 30 * 24 * 60 * 60,
    })
  })

  it('issues a 15-minute access token and reports when it expires', async () => {
    const { email, password } = await register()
    const response = await login(email, password)
    const payload = app.jwt.decode<{ iat: number; exp: number }>(
      tokensFrom(response).token,
    )

    expect(payload).not.toBeNull()
    expect((payload?.exp ?? 0) - (payload?.iat ?? 0)).toBe(15 * 60)
    const expiresAt = new Date(response.json().expiresAt).getTime()
    expect(Math.abs(expiresAt - (payload?.exp ?? 0) * 1000)).toBeLessThan(2000)
  })

  it('authenticates later requests with the access cookie alone', async () => {
    const { response: created, email, password } = await register()
    const user = created.json()
    const { token } = tokensFrom(await login(email, password))

    const response = await app.inject({
      method: 'GET',
      url: '/users',
      cookies: { cn_access: token },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json().id).toBe(user.id)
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

  it('rejects a still-valid access token whose user no longer exists', async () => {
    // Ex.: o seed resetou o banco com a pessoa logada
    const { user, headers } = await registerAndLogin()
    await db.delete(users).where(eq(users.id, user.id))

    for (const url of ['/users', '/workspaces']) {
      const response = await app.inject({ method: 'GET', url, headers })
      expect(response.statusCode, url).toBe(401)
    }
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
    const otherDevice = tokensFrom(await login(email, password)).refreshToken

    const response = await app.inject({
      method: 'PATCH',
      url: '/users',
      headers,
      payload: { currentPassword: password, newPassword: 'nova-senha' },
    })

    expect((await refresh(refreshToken)).statusCode).toBe(401)
    expect((await refresh(otherDevice)).statusCode).toBe(401)
    // E apaga os cookies desta sessão
    expect(cookie(response, 'cn_access')?.value).toBe('')
    expect(cookie(response, 'cn_refresh')?.value).toBe('')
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

  it('rejects access tokens issued before the password changed', async () => {
    const { user, email, password, headers } = await registerAndLogin()
    const otherDevice = tokensFrom(await login(email, password)).token
    // Token sem iatMs (emitido antes desta regra): vale o iat, em segundos
    const legacy = app.jwt.sign({ sub: user.id, typ: 'access' })

    const response = await app.inject({
      method: 'PATCH',
      url: '/users',
      headers,
      payload: { currentPassword: password, newPassword: 'nova-senha' },
    })
    expect(response.statusCode).toBe(200)

    for (const token of [headers.authorization.slice(7), otherDevice, legacy]) {
      const me = await app.inject({
        method: 'GET',
        url: '/users',
        headers: { authorization: `Bearer ${token}` },
      })
      expect(me.statusCode).toBe(401)
    }

    // Um login novo, com a senha nova, funciona
    const fresh = tokensFrom(await login(email, 'nova-senha')).token
    const me = await app.inject({
      method: 'GET',
      url: '/users',
      headers: { authorization: `Bearer ${fresh}` },
    })
    expect(me.statusCode).toBe(200)
  })

  it('tells other devices that the session ended because the password changed', async () => {
    const { email, password, refreshToken, headers } = await registerAndLogin()
    const otherDevice = tokensFrom(await login(email, password)).refreshToken
    // Rotacionado antes da troca: reusá-lo continua sendo reuso, sem motivo
    const rotated = tokensFrom(await refresh(refreshToken)).refreshToken

    await app.inject({
      method: 'PATCH',
      url: '/users',
      headers,
      payload: { currentPassword: password, newPassword: 'nova-senha' },
    })

    const response = await refresh(otherDevice)
    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({
      message: 'Refresh token inválido ou expirado',
      reason: 'password_changed',
    })
    expect(rotated).toBeTruthy()
    expect((await refresh(refreshToken)).json().reason).toBeUndefined()
  })

  it('keeps the access token valid when only the name changes', async () => {
    const { headers } = await registerAndLogin()

    await app.inject({
      method: 'PATCH',
      url: '/users',
      headers,
      payload: { name: 'Ana Maria' },
    })

    const me = await app.inject({ method: 'GET', url: '/users', headers })
    expect(me.statusCode).toBe(200)
  })
})

describe('POST /users/refresh', () => {
  it('exchanges the refresh cookie for a new working pair', async () => {
    const { user, refreshToken } = await registerAndLogin()
    const response = await refresh(refreshToken)

    expect(response.statusCode).toBe(200)
    expect(Object.keys(response.json())).toEqual(['expiresAt'])
    const pair = tokensFrom(response)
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
    const { refreshToken: legit } = tokensFrom(await refresh(stolen))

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

  it('rejects a request without the refresh cookie with 401', async () => {
    const response = await refresh()

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({
      message: 'Refresh token inválido ou expirado',
    })
  })

  it('clears the cookies when the session cannot be renewed', async () => {
    const response = await refresh(generateToken())

    expect(cookie(response, 'cn_access')?.value).toBe('')
    expect(cookie(response, 'cn_refresh')?.value).toBe('')
  })

  it('ignores a refresh token sent in the body', async () => {
    const { refreshToken } = await registerAndLogin()
    const response = await app.inject({
      method: 'POST',
      url: '/users/refresh',
      payload: { refreshToken },
    })

    expect(response.statusCode).toBe(401)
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
  it('revokes the refresh token and clears both cookies', async () => {
    const { refreshToken } = await registerAndLogin()

    const response = await logout(refreshToken)
    expect(response.statusCode).toBe(204)
    expect(cookie(response, 'cn_access')?.value).toBe('')
    expect(cookie(response, 'cn_refresh')?.value).toBe('')
    expect((await refresh(refreshToken)).statusCode).toBe(401)
  })

  it('keeps the other sessions alive', async () => {
    const { email, password, refreshToken } = await registerAndLogin()
    const otherDevice = tokensFrom(await login(email, password)).refreshToken

    await logout(refreshToken)
    expect((await refresh(otherDevice)).statusCode).toBe(200)
  })

  it('is idempotent', async () => {
    const { refreshToken } = await registerAndLogin()

    expect((await logout(refreshToken)).statusCode).toBe(204)
    expect((await logout(refreshToken)).statusCode).toBe(204)
    expect((await logout(generateToken())).statusCode).toBe(204)
    expect((await logout()).statusCode).toBe(204) // sem cookie
  })
})

describe('DELETE /users', () => {
  type Headers = { authorization: string }

  async function createWorkspace(headers: Headers, name = 'Time') {
    const response = await app.inject({
      method: 'POST',
      url: '/workspaces',
      headers,
      payload: { name },
    })
    return response.json().id as string
  }

  async function addMember(
    workspaceId: string,
    userId: string,
    role: WorkspaceRole,
  ) {
    await db.insert(workspaceMembers).values({ workspaceId, userId, role })
  }

  function deleteAccount(headers: Headers, payload?: unknown) {
    return app.inject({
      method: 'DELETE',
      url: '/users',
      headers,
      ...(payload ? { payload: payload as Record<string, unknown> } : {}),
    })
  }

  async function workspaceExists(id: string) {
    const rows = await db
      .select({ id: workspaces.id })
      .from(workspaces)
      .where(eq(workspaces.id, id))
    return rows.length === 1
  }

  async function roleOf(workspaceId: string, userId: string) {
    const [row] = await db
      .select({ role: workspaceMembers.role })
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.workspaceId, workspaceId),
          eq(workspaceMembers.userId, userId),
        ),
      )
    return row?.role ?? null
  }

  it('deletes the account and the workspaces where it is the only member', async () => {
    const { headers } = await registerAndLogin()
    const workspaceId = await createWorkspace(headers)

    const response = await deleteAccount(headers)

    expect(response.statusCode).toBe(204)
    // O token de acesso ainda é válido, mas o usuário não existe mais
    const profile = await app.inject({ method: 'GET', url: '/users', headers })
    expect(profile.statusCode).toBe(401)
    expect(await workspaceExists(workspaceId)).toBe(false)
  })

  it('keeps a workspace that has another owner', async () => {
    const owner = await registerAndLogin()
    const coOwner = await registerAndLogin()
    const workspaceId = await createWorkspace(owner.headers)
    await addMember(workspaceId, coOwner.user.id, 'owner')

    const response = await deleteAccount(owner.headers)

    expect(response.statusCode).toBe(204)
    expect(await workspaceExists(workspaceId)).toBe(true)
    expect(await roleOf(workspaceId, coOwner.user.id)).toBe('owner')
  })

  it('keeps the workspace when its creator has already left', async () => {
    const creator = await registerAndLogin()
    const heir = await registerAndLogin()
    const workspaceId = await createWorkspace(creator.headers)
    await addMember(workspaceId, heir.user.id, 'owner')
    await app.inject({
      method: 'DELETE',
      url: `/workspaces/${workspaceId}/members/${creator.user.id}`,
      headers: creator.headers,
    })

    const response = await deleteAccount(creator.headers)

    expect(response.statusCode).toBe(204)
    expect(await workspaceExists(workspaceId)).toBe(true)
    const [row] = await db
      .select({ ownerId: workspaces.ownerId })
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
    expect(row.ownerId).toBeNull() // só registrava quem criou
  })

  it('refuses with 409 when it is the only owner of a workspace with other members', async () => {
    const owner = await registerAndLogin()
    const member = await registerAndLogin()
    const workspaceId = await createWorkspace(owner.headers, 'Projeto X')
    await addMember(workspaceId, member.user.id, 'editor')

    const response = await deleteAccount(owner.headers)

    expect(response.statusCode).toBe(409)
    expect(response.json().message).toContain('Projeto X')
    // Nada mudou: a conta e o workspace continuam
    const profile = await app.inject({
      method: 'GET',
      url: '/users',
      headers: owner.headers,
    })
    expect(profile.statusCode).toBe(200)
    expect(await roleOf(workspaceId, owner.user.id)).toBe('owner')
  })

  it('promotes the chosen member and deletes the account', async () => {
    const owner = await registerAndLogin()
    const member = await registerAndLogin()
    const workspaceId = await createWorkspace(owner.headers)
    await addMember(workspaceId, member.user.id, 'viewer')

    const response = await deleteAccount(owner.headers, {
      transfers: [{ workspaceId, newOwnerId: member.user.id }],
    })

    expect(response.statusCode).toBe(204)
    expect(await workspaceExists(workspaceId)).toBe(true)
    expect(await roleOf(workspaceId, member.user.id)).toBe('owner')
  })

  it('rejects a new owner who is not a member with 400, changing nothing', async () => {
    const owner = await registerAndLogin()
    const member = await registerAndLogin()
    const outsider = await registerAndLogin()
    const workspaceId = await createWorkspace(owner.headers)
    await addMember(workspaceId, member.user.id, 'editor')

    const response = await deleteAccount(owner.headers, {
      transfers: [{ workspaceId, newOwnerId: outsider.user.id }],
    })

    expect(response.statusCode).toBe(400)
    expect(await roleOf(workspaceId, owner.user.id)).toBe('owner')
    expect(await roleOf(workspaceId, member.user.id)).toBe('editor')
  })

  it('lists what happens to each workspace in GET /users/deletion-check', async () => {
    const owner = await registerAndLogin()
    const member = await registerAndLogin()
    const shared = await createWorkspace(owner.headers, 'Compartilhado')
    const solo = await createWorkspace(owner.headers, 'Só meu')
    await addMember(shared, member.user.id, 'editor')
    // Onde é só editor, nada a decidir
    const others = await createWorkspace(member.headers, 'Do outro')
    await addMember(others, owner.user.id, 'editor')

    const response = await app.inject({
      method: 'GET',
      url: '/users/deletion-check',
      headers: owner.headers,
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({
      needsNewOwner: [
        {
          workspaceId: shared,
          name: 'Compartilhado',
          candidates: [
            { userId: member.user.id, name: 'Ana', email: member.email },
          ],
        },
      ],
      deletedWithAccount: [{ workspaceId: solo, name: 'Só meu' }],
    })
  })
})
