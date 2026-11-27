import { z } from 'zod'
import {
  postWorkspacesWorkspaceIdMembersBodyEmailMax,
  postWorkspacesWorkspaceIdMembersBodyEmailRegExp,
} from '@/api/generated/zod/members/members.zod'

/*
 * Adicionar membro (T14). Limites: os do schema gerado pelo Orval (o mesmo
 * formato de email do cadastro). Mensagem: a do cadastro (handoff 5b).
 */

const EMAIL_MESSAGE = 'Informe um email válido'

export const addMemberSchema = z.object({
  email: z
    .string()
    .trim()
    .max(postWorkspacesWorkspaceIdMembersBodyEmailMax, EMAIL_MESSAGE)
    .regex(postWorkspacesWorkspaceIdMembersBodyEmailRegExp, EMAIL_MESSAGE),
  role: z.enum(['owner', 'editor', 'viewer']),
})

export type AddMemberValues = z.infer<typeof addMemberSchema>
