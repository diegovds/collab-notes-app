import { z } from 'zod'

// Mesmos limites das colunas (db/schema/users.ts). Sem o max, um valor maior
// passaria pela validação e o banco recusaria com erro 500 em vez de 400.
export const userNameSchema = z.string().min(2).max(120)
export const userEmailSchema = z.email().max(255).toLowerCase()

export const createUserSchema = z.object({
  name: userNameSchema,
  email: userEmailSchema,
  password: z.string().min(6),
})

export const loginSchema = z.object({
  email: userEmailSchema,
  password: z.string().min(6),
})

export const updateUserSchema = z
  .object({
    name: userNameSchema.optional(),
    email: userEmailSchema.optional(),
    currentPassword: z.string().min(6).optional(),
    newPassword: z.string().min(6).optional(),
  })
  .refine(
    (data) => Boolean(data.newPassword) === Boolean(data.currentPassword),
    {
      message: 'currentPassword e newPassword devem ser informados juntos',
    },
  )

export const userResponseSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const refreshTokenSchema = z.object({ refreshToken: z.string().min(1) })

export const tokenResponseSchema = z.object({
  token: z.string().describe('Token de acesso (JWT, 15 minutos)'),
  refreshToken: z
    .string()
    .describe('Troca por um par novo em /users/refresh (30 dias, uso único)'),
})

export type CreateUserInput = z.infer<typeof createUserSchema>
export type UpdateUserInput = z.infer<typeof updateUserSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>
