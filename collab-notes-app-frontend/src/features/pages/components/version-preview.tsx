'use client'

import '@blocknote/mantine/style.css'
import '@/components/editor/page-editor.css'
import { BlockNoteEditor } from '@blocknote/core'
import { pt } from '@blocknote/core/locales'
import { yDocToBlocks } from '@blocknote/core/yjs'
import { BlockNoteView } from '@blocknote/mantine'
import { useCreateBlockNote } from '@blocknote/react'
import { useMemo } from 'react'
import * as Y from 'yjs'
import { EDITOR_THEME, FRAGMENT } from '@/components/editor/page-editor'

/** O estado vem em base64 (a API manda JSON). */
function decode(base64: string) {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/**
 * O conteúdo de uma versão antiga (T10, prévia): o estado do Yjs vira blocos
 * do BlockNote, mostrados no mesmo tema do editor, só para ler. Não há
 * conexão nem presença: é uma foto. Quem usa troca a `key` a cada versão.
 */
export default function VersionPreview({ state }: { state: string }) {
  const blocks = useMemo(() => {
    const doc = new Y.Doc()
    Y.applyUpdate(doc, decode(state))
    // Um editor sem tela só para converter (mesmo esquema de blocos)
    const converter = BlockNoteEditor.create()
    const result = yDocToBlocks(converter, doc, FRAGMENT)
    doc.destroy()
    return result
  }, [state])

  const editor = useCreateBlockNote(
    {
      dictionary: pt,
      initialContent: blocks.length > 0 ? blocks : undefined,
    },
    [blocks],
  )

  return (
    <BlockNoteView
      editor={editor}
      editable={false}
      theme={{ light: EDITOR_THEME, dark: EDITOR_THEME }}
      className="page-editor"
    />
  )
}
