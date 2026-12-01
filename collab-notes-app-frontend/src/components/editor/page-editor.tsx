'use client'

import '@blocknote/mantine/style.css'
import './page-editor.css'
import { pt } from '@blocknote/core/locales'
import { withCollaboration, YCursorExtension } from '@blocknote/core/yjs'
import { BlockNoteView, type Theme } from '@blocknote/mantine'
import { BlockNoteContext, useCreateBlockNote } from '@blocknote/react'
import { useEffect, useState } from 'react'
import { presenceColor, presenceSelectionColor } from '@/components/presence'
import type { Collaborator } from '@/hooks/use-presence'
import { useTheme } from '@/hooks/use-theme'
import type { CollabSession } from '@/lib/collab'

// Fragmento do documento: o mesmo nome que o back-end usa (shared-doc.ts)
export const FRAGMENT = 'document-store'

/**
 * Tema do handoff aplicado ao BlockNote: só fontes e cores, sem redesenhar
 * os blocos. As cores são as variáveis do app, então o mesmo tema serve aos
 * dois esquemas.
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

type CursorUser = { id?: unknown; name: string; hue?: unknown }

/** Os cursores já desenhados, pelo id da pessoa (para trocar o nome). */
type CursorRegistry = Map<string, HTMLElement>

function paintCursor(base: HTMLElement, user: CursorUser) {
  if (typeof user.hue === 'number') {
    base.style.setProperty('--cursor-color', presenceColor(user.hue))
  }
  const label = base.querySelector('.cn-cursor__label')
  if (label && label.textContent !== user.name) label.textContent = user.name
}

/**
 * O cursor de outra pessoa no texto (handoff, "Cursor"): barra de 2px na cor
 * dela, com o nome num rótulo 600 11px e raio 4 4 4 0. As classes ficam em
 * page-editor.css. A estrutura (espaços invisíveis em volta) é a do
 * BlockNote, para o cursor não quebrar a linha.
 *
 * O BlockNote guarda o elemento de cada cursor e não o refaz: o registro
 * deixa o editor trocar o nome e a cor depois (o convidado que escolhe um
 * apelido, T12).
 */
const cursorRenderer = (registry: CursorRegistry) => (user: CursorUser) => {
  const base = document.createElement('span')
  base.className = 'cn-cursor'
  const caret = document.createElement('span')
  caret.className = 'cn-cursor__caret'
  caret.contentEditable = 'false'
  const label = document.createElement('span')
  label.className = 'cn-cursor__label'
  caret.append(label)
  base.append('⁠', caret, '⁠')
  paintCursor(base, user)
  if (typeof user.id === 'string') registry.set(user.id, base)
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
  // Um registro por editor (o editor só é recriado com outra sessão)
  const [cursors] = useState<CursorRegistry>(() => new Map())
  const [renderCursor] = useState(() => cursorRenderer(cursors))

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

  // O nome ou a cor mudaram depois de criado (o convidado escolheu um
  // apelido, T12): anuncia de novo no awareness. O editor é de fora do
  // React: efeito
  const { id, name, hue } = user
  useEffect(() => {
    editor.getExtension(YCursorExtension)?.updateUser({
      id,
      name,
      hue,
      color: selectionColor(hue),
    } as unknown as { name: string; color: string })
  }, [editor, id, name, hue])

  // Outra pessoa trocou o nome (ou a cor) no awareness: o cursor dela, já
  // desenhado, acompanha. O awareness é de fora do React: efeito
  useEffect(() => {
    const { awareness } = session.provider
    const repaint = () => {
      for (const state of awareness.getStates().values()) {
        const other = state.user as CursorUser | undefined
        const base = typeof other?.id === 'string' && cursors.get(other.id)
        if (base && other) paintCursor(base, other)
      }
    }
    awareness.on('change', repaint)
    return () => awareness.off('change', repaint)
  }, [session, cursors])

  return <ThemedBlockNoteView editor={editor} editable={editable} />
}

/**
 * O BlockNoteView com o tema do app (editor e prévia de versão). O
 * BlockNote escolhe o esquema dos menus pelo sistema; o contexto passa o
 * tema escolhido no app (Sistema, Claro, Escuro), para os dois baterem.
 */
export function ThemedBlockNoteView(props: {
  // O editor do esquema padrão (o BlockNoteView é genérico e o
  // ComponentProps perderia o esquema)
  editor: ReturnType<typeof useCreateBlockNote>
  editable: boolean
}) {
  const { resolved } = useTheme()
  return (
    <BlockNoteContext.Provider
      value={{ colorSchemePreference: resolved ?? 'light' }}
    >
      <BlockNoteView
        {...props}
        theme={EDITOR_THEME}
        // Tema do handoff (fonte, tamanho, alinhamento): page-editor.css
        className="page-editor"
      />
    </BlockNoteContext.Provider>
  )
}
