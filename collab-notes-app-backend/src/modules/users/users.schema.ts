import { z } from 'zod'

export const createUserSchema = z.object({
  name: z.string().min(2),
  email: z.email().toLowerCase(),
  password: z.string().min(6),
})

export const loginSchema = z.object({
  email: z.email().toLowerCase(),
  password: z.string().min(6),
})

export const updateUserSchema = z
  .object({
    name: z.string().min(2).optional(),
    email: z.email().toLowerCase().optional(),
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
