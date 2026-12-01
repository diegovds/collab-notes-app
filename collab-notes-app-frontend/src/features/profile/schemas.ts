import { z } from 'zod'
import { emailField, nameField, newPasswordField } from '@/lib/account-fields'

/* Perfil (T16): os mesmos campos (e mensagens) do cadastro. */

export const accountSchema = z.object({ name: nameField, email: emailField })
export type AccountValues = z.infer<typeof accountSchema>

export const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Informe sua senha atual'),
  newPassword: newPasswordField,
})
export type PasswordValues = z.infer<typeof passwordSchema>

/** A palavra que libera a exclusão da conta (brief: não pede a senha). */
export const DELETE_WORD = 'EXCLUIR'
