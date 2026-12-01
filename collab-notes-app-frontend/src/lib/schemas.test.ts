import { describe, expect, it } from 'vitest'
import {
  postUsersBodyNameMax,
  postUsersBodyPasswordMax,
} from '@/api/generated/zod/users/users.zod'
import { signInSchema, signUpSchema } from '@/features/auth/schemas'
import { addMemberSchema } from '@/features/members/schemas'
import { PAST_DATE_MESSAGE, shareLinkSchema } from '@/features/pages/schemas'
import { DELETE_WORD } from '@/features/profile/schemas'
import { pageIconSchema, pageTitleSchema, UNTITLED } from './page-schemas'

/*
 * Os schemas dos formulários: limites do Zod gerado pelo Orval (os mesmos
 * do back-end), mensagens do handoff e regras que o Swagger não passa.
 */

const errorOf = (result: {
  success: boolean
  error?: { issues: { message: string }[] }
}) => (result.success ? null : result.error?.issues[0]?.message)

const account = {
  name: 'Ana Ribeiro',
  email: 'ana@example.com',
  password: 'senha123',
}

describe('signUpSchema', () => {
  it('accepts a valid account and trims the name', () => {
    const result = signUpSchema.parse({ ...account, name: '  Ana  ' })
    expect(result.name).toBe('Ana')
  })

  it('uses the handoff messages', () => {
    expect(errorOf(signUpSchema.safeParse({ ...account, name: 'A' }))).toBe(
      `O nome precisa ter de 2 a ${postUsersBodyNameMax} caracteres`,
    )
    expect(errorOf(signUpSchema.safeParse({ ...account, email: 'ana' }))).toBe(
      'Informe um email válido',
    )
    expect(
      errorOf(signUpSchema.safeParse({ ...account, password: '123' })),
    ).toBe('A senha precisa ter pelo menos 6 caracteres')
  })

  it('counts password bytes, not characters (bcrypt uses 72 bytes)', () => {
    const ascii = 'a'.repeat(postUsersBodyPasswordMax)
    expect(
      signUpSchema.safeParse({ ...account, password: ascii }).success,
    ).toBe(true)
    // 40 "ç" são 40 caracteres, mas 80 bytes
    expect(
      signUpSchema.safeParse({ ...account, password: 'ç'.repeat(40) }).success,
    ).toBe(false)
  })
})

describe('signInSchema', () => {
  it('does not apply the sign-up password limits (old accounts)', () => {
    expect(
      signInSchema.safeParse({ email: 'ana@example.com', password: '123' })
        .success,
    ).toBe(true)
    expect(
      errorOf(
        signInSchema.safeParse({ email: 'ana@example.com', password: '' }),
      ),
    ).toBe('Informe sua senha')
  })
})

describe('addMemberSchema', () => {
  it('requires a valid email and a known role', () => {
    expect(
      addMemberSchema.safeParse({
        email: ' bruno@example.com ',
        role: 'editor',
      }).success,
    ).toBe(true)
    expect(
      addMemberSchema.safeParse({ email: 'bruno@example.com', role: 'admin' })
        .success,
    ).toBe(false)
  })
})

describe('shareLinkSchema', () => {
  const future = '2099-12-20T18:00'

  it('ignores the date when the link has no expiry', () => {
    expect(
      shareLinkSchema.safeParse({
        role: 'viewer',
        expiry: 'never',
        expiresAt: '',
      }).success,
    ).toBe(true)
  })

  it('asks for the date and refuses one in the past', () => {
    expect(
      errorOf(
        shareLinkSchema.safeParse({
          role: 'viewer',
          expiry: 'date',
          expiresAt: '',
        }),
      ),
    ).toBe('Escolha a data e a hora')
    expect(
      errorOf(
        shareLinkSchema.safeParse({
          role: 'viewer',
          expiry: 'date',
          expiresAt: '2020-01-01T10:00',
        }),
      ),
    ).toBe(PAST_DATE_MESSAGE)
    expect(
      shareLinkSchema.safeParse({
        role: 'editor',
        expiry: 'date',
        expiresAt: future,
      }).success,
    ).toBe(true)
  })
})

describe('pageTitleSchema', () => {
  it('turns an empty title into "Sem título"', () => {
    expect(pageTitleSchema.parse({ title: '   ' }).title).toBe(UNTITLED)
    expect(pageTitleSchema.parse({ title: ' Roadmap ' }).title).toBe('Roadmap')
  })
})

describe('pageIconSchema', () => {
  it('accepts one emoji, even one made of several code points', () => {
    expect(pageIconSchema.safeParse({ icon: '🗺️' }).success).toBe(true)
    expect(pageIconSchema.safeParse({ icon: '👩🏽‍💻' }).success).toBe(true)
    expect(pageIconSchema.safeParse({ icon: '🇧🇷' }).success).toBe(true)
  })

  it('refuses text, two emojis or nothing', () => {
    expect(errorOf(pageIconSchema.safeParse({ icon: 'A' }))).toBe(
      'Use um emoji só',
    )
    expect(errorOf(pageIconSchema.safeParse({ icon: '🗺️📌' }))).toBe(
      'Use um emoji só',
    )
    expect(errorOf(pageIconSchema.safeParse({ icon: ' ' }))).toBe(
      'Cole ou digite um emoji',
    )
  })
})

describe('DELETE_WORD', () => {
  it('is the word that unlocks account deletion', () => {
    expect(DELETE_WORD).toBe('EXCLUIR')
  })
})
