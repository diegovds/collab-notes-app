'use client'

import '@blocknote/mantine/style.css'
import './page-editor.css'
import { pt } from '@blocknote/core/locales'
import { withCollaboration } from '@blocknote/core/yjs'
import { BlockNoteView, type Theme } from '@blocknote/mantine'
import { useCreateBlockNote } from '@blocknote/react'
import { presenceColor, presenceSelectionColor } from '@/components/presence'
import type { CollabSession } from '../hooks/use-collab'
import type { Collaborator } from '../hooks/use-presence'

// Fragmento do documento: o mesmo nome que o back-end usa (shared-doc.ts)
export const FRAGMENT = 'document-store'

/**
 * Tema do handoff aplicado ao BlockNote: só fontes e cores, sem redesenhar
 * os blocos. As cores são as variáveis do app, então o mesmo tema serve aos
 * dois esquemas (claro e escuro seguem o sistema, como o resto do app).
 */
export const EDITOR_THEME: Theme = {
  fontFamily: 'var(--font-schibsted-grotesk), system-ui, sans-serif',
  borderRadius: 7,
  colors: {
    editor: { text: 'var(--fg)', background: 'transparent' },
    menu: { text: 'var(--fg)', background: 'var(--surface)' },
    tooltip: { text: 'var(--bg)', background: 'var(--fg)' },
    hovered: { text: 'var(--fg)', background: 'var(--hover)' },
    selected: { text: 'var(--accent-fg)', background: 'var(--accent)' },
    disabled: { text: 'var(--fg3)', background: 'var(--hover)' },
    shadow: 'var(--line)',
    border: 'var(--line)',
    sideMenu: 'var(--fg3)',
  },
}

/**
 * A seleção de outra pessoa vem do y-prosemirror, que a monta como
 * `background-color: ${cor}70` (supõe uma cor hex e acrescenta a
 * opacidade). Para usar a cor do tema atual a 24%, como no handoff, a "cor"
 * enviada fecha a declaração com o color-mix, e o "70" acrescentado vira o
 * valor de uma variável que ninguém usa.
 */
const selectionColor = (hue: number) =>
  `${presenceSelectionColor(hue)}; --yjs-alpha:`

/**
 * O cursor de outra pessoa no texto (handoff, "Cursor"): barra de 2px na cor
 * dela, com o nome num rótulo 600 11px e raio 4 4 4 0. As classes ficam em
 * page-editor.css. A estrutura (espaços invisíveis em volta) é a do
 * BlockNote, para o cursor não quebrar a linha.
 */
function renderCursor(user: { name: string; hue?: unknown }) {
  const base = document.createElement('span')
  base.className = 'cn-cursor'
  if (typeof user.hue === 'number') {
    base.style.setProperty('--cursor-color', presenceColor(user.hue))
  }
  const caret = document.createElement('span')
  caret.className = 'cn-cursor__caret'
  caret.contentEditable = 'false'
  const label = document.createElement('span')
  label.className = 'cn-cursor__label'
  label.textContent = user.name
  caret.append(label)
  base.append('⁠', caret, '⁠')
  return base
}

type PageEditorProps = {
  session: CollabSession
  /** Quem escreve aqui: o id e o matiz dão a cor dos outros verem */
  user: Collaborator
  editable: boolean
}

/**
 * O conteúdo da página no editor de blocos (BlockNote), ligado ao Yjs: o
 * que se escreve vai para o documento compartilhado, e o dos outros chega
 * sozinho. Em português (dicionário `pt` do BlockNote). Mostra o cursor e a
 * seleção de quem mais está na página, com o nome e a cor de cada um; a
 * própria pessoa não vê o próprio cursor rotulado.
 */
export default function PageEditor({
  session,
  user,
  editable,
}: PageEditorProps) {
  const editor = useCreateBlockNote(
    withCollaboration({
      dictionary: pt,
      collaboration: {
        fragment: session.doc.getXmlFragment(FRAGMENT),
        provider: session.provider,
        // O awareness leva id e matiz (os avatares do topo usam) e a cor da
        // seleção já no formato que o y-prosemirror espera (acima)
        user: { ...user, color: selectionColor(user.hue) },
        renderCursor,
        // Rótulo sempre à mostra (handoff), não só enquanto a pessoa digita
        showCursorLabels: 'always',
      },
    }),
    [session],
  )

  return (
    <BlockNoteView
      editor={editor}
      editable={editable}
      theme={{ light: EDITOR_THEME, dark: EDITOR_THEME }}
      // Tema do handoff (fonte, tamanho, alinhamento): page-editor.css
      className="page-editor"
    />
  )
}
