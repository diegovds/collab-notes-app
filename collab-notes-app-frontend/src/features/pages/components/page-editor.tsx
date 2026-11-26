'use client'

import '@blocknote/mantine/style.css'
import './page-editor.css'
import { pt } from '@blocknote/core/locales'
import { withCollaboration } from '@blocknote/core/yjs'
import { BlockNoteView, type Theme } from '@blocknote/mantine'
import { useCreateBlockNote } from '@blocknote/react'
import type { CollabSession } from '../hooks/use-collab'

// Fragmento do documento: o mesmo nome que o back-end usa (shared-doc.ts)
const FRAGMENT = 'document-store'

/**
 * Tema do handoff aplicado ao BlockNote: só fontes e cores, sem redesenhar
 * os blocos. As cores são as variáveis do app, então o mesmo tema serve aos
 * dois esquemas (claro e escuro seguem o sistema, como o resto do app).
 */
const THEME: Theme = {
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

export type EditorUser = { name: string; color: string }

type PageEditorProps = {
  session: CollabSession
  user: EditorUser
  editable: boolean
}

/**
 * O conteúdo da página no editor de blocos (BlockNote), ligado ao Yjs: o
 * que se escreve vai para o documento compartilhado, e o dos outros chega
 * sozinho. Em português (dicionário `pt` do BlockNote).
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
        user,
      },
    }),
    [session],
  )

  return (
    <BlockNoteView
      editor={editor}
      editable={editable}
      theme={{ light: THEME, dark: THEME }}
      // Tema do handoff (fonte, tamanho, alinhamento): page-editor.css
      className="page-editor"
    />
  )
}
