import { z } from 'zod'

// Mesmos limites das colunas (db/schema/users.ts). Sem o max, um valor maior
// passaria pela validação e o banco recusaria com erro 500 em vez de 400.
export const userNameSchema = z.string().min(2).max(120)
export const userEmailSchema = z.email().max(255).toLowerCase()

// O bcrypt só usa os primeiros 72 bytes: além disso, duas senhas com o mesmo
// começo valeriam igual. O max(72) em caracteres aparece no Swagger (e no Zod
// gerado do front); a checagem em bytes pega acentos e emojis, que ocupam
// mais de um byte. Só para senha nova: login e senha atual não têm limite,
// para não trancar contas criadas antes desta regra.
const PASSWORD_MAX_BYTES = 72
export const newPasswordSchema = z
  .string()
  .min(6)
  .max(PASSWORD_MAX_BYTES)
  .refine((value) => Buffer.byteLength(value, 'utf8') <= PASSWORD_MAX_BYTES, {
    message: `A senha pode ter no máximo ${PASSWORD_MAX_BYTES} bytes`,
  })

export const createUserSchema = z.object({
  name: userNameSchema,
  email: userEmailSchema,
  password: newPasswordSchema,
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
    newPassword: newPasswordSchema.optional(),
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

// Fora do documento: para cada workspace onde a pessoa é a única owner e há
// outros membros, quem passa a ser owner. O corpo é opcional: sem ele, o
// Fastify entrega null (não undefined, então .default() não serviria).
export const deleteUserSchema = z
  .object({
    transfers: z
      .array(z.object({ workspaceId: z.uuid(), newOwnerId: z.uuid() }))
      .default([]),
  })
  .nullish()

const workspaceRefSchema = z.object({ workspaceId: z.uuid(), name: z.string() })

export const deletionCheckResponseSchema = z.object({
  needsNewOwner: z
    .array(
      workspaceRefSchema.extend({
        candidates: z.array(
          z.object({ userId: z.uuid(), name: z.string(), email: z.string() }),
        ),
      }),
    )
    .describe('Escolha um novo owner entre os candidates de cada um'),
  deletedWithAccount: z
    .array(workspaceRefSchema)
    .describe('Workspaces em que a pessoa é a única integrante'),
})

export type CreateUserInput = z.infer<typeof createUserSchema>
export type UpdateUserInput = z.infer<typeof updateUserSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>
export type DeleteUserInput = z.infer<typeof deleteUserSchema>
