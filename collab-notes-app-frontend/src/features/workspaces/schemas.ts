import { z } from 'zod'
import {
  patchPagesIdBodyIconMax,
  patchPagesIdBodyTitleMax,
} from '@/api/generated/zod/pages/pages.zod'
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

/** Título que a página ganha quando fica vazio (brief, seção 4) */
export const UNTITLED = 'Sem título'

// Renomear na árvore: vazio volta a "Sem título"
export const renamePageSchema = z.object({
  title: z
    .string()
    .trim()
    .max(
      patchPagesIdBodyTitleMax,
      `O título pode ter até ${patchPagesIdBodyTitleMax} caracteres`,
    )
    .transform((title) => title || UNTITLED),
})

export type RenamePageInput = z.input<typeof renamePageSchema>
export type RenamePageValues = z.output<typeof renamePageSchema>

const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u
const graphemes = new Intl.Segmenter('pt-BR', { granularity: 'grapheme' })

// Ícone da página: um emoji só (brief, seção 4: "um emoji, até 32
// caracteres"). Um emoji com tom de pele ou de família é um caractere
// visível, mas vários pontos de código; por isso conta-se por grafema
export const pageIconSchema = z.object({
  icon: z
    .string()
    .trim()
    .refine((value) => value.length > 0, 'Cole ou digite um emoji')
    .refine(
      (value) =>
        value.length <= patchPagesIdBodyIconMax &&
        [...graphemes.segment(value)].length === 1 &&
        EMOJI.test(value),
      'Use um emoji só',
    ),
})

export type PageIconValues = z.infer<typeof pageIconSchema>
