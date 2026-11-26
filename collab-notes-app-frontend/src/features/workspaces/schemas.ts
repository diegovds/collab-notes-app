import { z } from 'zod'
import {
  postWorkspacesBodyNameMax,
  postWorkspacesBodyNameMin,
} from '@/api/generated/zod/workspaces/workspaces.zod'

// Limites do schema gerado pelo Orval (iguais aos do back-end)
export const workspaceNameField = z
  .string()
  .trim()
  .min(postWorkspacesBodyNameMin, 'Informe o nome do workspace')
  .max(
    postWorkspacesBodyNameMax,
    `O nome pode ter até ${postWorkspacesBodyNameMax} caracteres`,
  )

export const createWorkspaceSchema = z.object({ name: workspaceNameField })

export type CreateWorkspaceValues = z.infer<typeof createWorkspaceSchema>

export const WORKSPACE_NAME_HINT = `De ${postWorkspacesBodyNameMin} a ${postWorkspacesBodyNameMax} caracteres`
