import {
  BlockNoteSchema,
  createHeadingBlockSpec,
  defaultBlockSpecs,
} from '@blocknote/core'

/**
 * Os blocos que o produto suporta (brief: texto, títulos, listas,
 * checklists, citações e código). O BlockNote traz mais por padrão (imagem,
 * vídeo, áudio, arquivo, tabela, lista recolhível, divisor), mas não há
 * upload nem design para eles: fora do esquema, somem do menu "/" e da
 * troca de tipo de bloco.
 *
 * Títulos só de 1 a 3 (o seed e o handoff não usam mais) e sem a versão
 * recolhível. O mesmo esquema serve ao editor e à prévia de versão.
 */
export const EDITOR_SCHEMA = BlockNoteSchema.create({
  blockSpecs: {
    paragraph: defaultBlockSpecs.paragraph,
    heading: createHeadingBlockSpec({
      levels: [1, 2, 3],
      allowToggleHeadings: false,
    }),
    bulletListItem: defaultBlockSpecs.bulletListItem,
    numberedListItem: defaultBlockSpecs.numberedListItem,
    checkListItem: defaultBlockSpecs.checkListItem,
    quote: defaultBlockSpecs.quote,
    codeBlock: defaultBlockSpecs.codeBlock,
  },
})

export type AppEditor = typeof EDITOR_SCHEMA.BlockNoteEditor
