import { z } from 'zod'
import {
  patchPagesIdBodyIconMax,
  patchPagesIdBodyTitleMax,
} from '@/api/generated/zod/pages/pages.zod'

/**
 * Schemas de página usados por mais de uma área: a árvore (workspaces) e a
 * própria página (pages). Os limites vêm do Zod gerado pelo Orval.
 */

/** Título que a página ganha quando fica vazio (brief, seção 4) */
export const UNTITLED = 'Sem título'

// Título (renomear na árvore, título da página): vazio volta a "Sem título"
export const pageTitleSchema = z.object({
  title: z
    .string()
    .trim()
    .max(
      patchPagesIdBodyTitleMax,
      `O título pode ter até ${patchPagesIdBodyTitleMax} caracteres`,
    )
    .transform((title) => title || UNTITLED),
})

export type PageTitleInput = z.input<typeof pageTitleSchema>
export type PageTitleValues = z.output<typeof pageTitleSchema>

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
