import { randomUUID } from 'node:crypto'
import * as Y from 'yjs'
import { EDITOR_FRAGMENT } from '../../modules/collab/shared-doc.js'

/**
 * Conteúdo de página no formato que o BlockNote (0.57) grava no Yjs, para o
 * editor abrir o seed como abre o que foi escrito nele. A estrutura foi lida
 * de um documento salvo pelo próprio editor:
 *
 *   blockGroup
 *     blockContainer { id }
 *       paragraph { backgroundColor, textColor, textAlignment } → texto
 *       heading { …, level } (o front não usa títulos recolhíveis)
 *       bulletListItem / numberedListItem { … }
 *       checkListItem { …, checked }
 *       quote { backgroundColor, textColor }
 *       codeBlock { language }
 */
export type Block =
  | { type: 'paragraph'; text: string }
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | { type: 'bulletListItem'; text: string }
  | { type: 'numberedListItem'; text: string }
  | { type: 'checkListItem'; text: string; checked: boolean }
  | { type: 'quote'; text: string }
  | { type: 'codeBlock'; text: string; language: string }

export const p = (text: string): Block => ({ type: 'paragraph', text })
export const h2 = (text: string): Block => ({ type: 'heading', level: 2, text })
export const h3 = (text: string): Block => ({ type: 'heading', level: 3, text })
export const bullet = (text: string): Block => ({
  type: 'bulletListItem',
  text,
})
export const numbered = (text: string): Block => ({
  type: 'numberedListItem',
  text,
})
export const todo = (text: string, checked = false): Block => ({
  type: 'checkListItem',
  text,
  checked,
})
export const quote = (text: string): Block => ({ type: 'quote', text })
export const code = (text: string, language = 'text'): Block => ({
  type: 'codeBlock',
  text,
  language,
})

const COLORS = { backgroundColor: 'default', textColor: 'default' }
const TEXT_BLOCK = { ...COLORS, textAlignment: 'left' }

function attributesOf(block: Block): Record<string, unknown> {
  switch (block.type) {
    case 'heading':
      return { ...TEXT_BLOCK, level: block.level }
    case 'checkListItem':
      return { ...TEXT_BLOCK, checked: block.checked }
    case 'quote':
      return COLORS
    case 'codeBlock':
      return { language: block.language }
    default:
      return TEXT_BLOCK
  }
}

function toContainer(block: Block) {
  const container = new Y.XmlElement('blockContainer')
  container.setAttribute('id', randomUUID())

  const element = new Y.XmlElement(block.type)
  for (const [key, value] of Object.entries(attributesOf(block))) {
    // O y-prosemirror guarda os atributos com o tipo original (número,
    // booleano); a tipagem do Yjs só prevê texto
    element.setAttribute(key, value as string)
  }
  if (block.text) {
    const text = new Y.XmlText()
    text.insert(0, block.text)
    element.insert(0, [text])
  }

  container.insert(0, [element])
  return container
}

/** Um documento Yjs com os blocos, no fragmento que o editor usa. */
export function buildDoc(blocks: Block[]) {
  const doc = new Y.Doc()
  const group = new Y.XmlElement('blockGroup')
  // Página vazia: um parágrafo vazio, como o editor cria
  group.insert(0, (blocks.length ? blocks : [p('')]).map(toContainer))
  doc.getXmlFragment(EDITOR_FRAGMENT).insert(0, [group])
  return doc
}
