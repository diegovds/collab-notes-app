import { z } from 'zod'
import {
  postUsersBodyEmailMax,
  postUsersBodyEmailRegExp,
  postUsersBodyNameMax,
  postUsersBodyNameMin,
  postUsersBodyPasswordMax,
  postUsersBodyPasswordMin,
} from '@/api/generated/zod/users/users.zod'

/*
 * Limites: os do schema gerado pelo Orval (iguais aos do back-end).
 * Mensagens: as do handoff (tela 5b).
 */

const NAME_MESSAGE = `O nome precisa ter de ${postUsersBodyNameMin} a ${postUsersBodyNameMax} caracteres`
const EMAIL_MESSAGE = 'Informe um email válido'
const PASSWORD_MAX_MESSAGE = `A senha pode ter até ${postUsersBodyPasswordMax} caracteres (acentos e emojis contam mais)`

// O back-end conta bytes (bcrypt usa só 72); o Swagger só passa caracteres
const byteLength = (value: string) => new TextEncoder().encode(value).length

export const nameField = z
  .string()
  .trim()
  .min(postUsersBodyNameMin, NAME_MESSAGE)
  .max(postUsersBodyNameMax, NAME_MESSAGE)

export const emailField = z
  .string()
  .trim()
  .max(postUsersBodyEmailMax, EMAIL_MESSAGE)
  .regex(postUsersBodyEmailRegExp, EMAIL_MESSAGE)

export const newPasswordField = z
  .string()
  .min(
    postUsersBodyPasswordMin,
    `A senha precisa ter pelo menos ${postUsersBodyPasswordMin} caracteres`,
  )
  .refine((value) => byteLength(value) <= postUsersBodyPasswordMax, {
    message: PASSWORD_MAX_MESSAGE,
  })

export const signUpSchema = z.object({
  name: nameField,
  email: emailField,
  password: newPasswordField,
})

export type SignUpValues = z.infer<typeof signUpSchema>

/*
 * Login (T2): só confere o formato. Os limites de senha (6 a 72) não entram:
 * uma conta antiga pode ter senha fora deles, e o back-end aceita no login.
 */
export const signInSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Informe sua senha'),
})

export type SignInValues = z.infer<typeof signInSchema>
