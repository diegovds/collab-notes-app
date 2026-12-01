import { z } from 'zod'
import { emailField, nameField, newPasswordField } from '@/lib/account-fields'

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
