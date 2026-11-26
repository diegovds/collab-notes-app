'use client'

import { usePageIconForm } from '../hooks/use-page-icon-form'
import type { TreePage } from '../hooks/use-page-tree'

// Emojis comuns em documentos de trabalho; qualquer outro pode ser colado
// biome-ignore format: a grade, 8 por linha como na tela
const EMOJIS = [
  '📌', '🗺️', '📅', '🧪', '📝', '📊', '📈', '💡',
  '✅', '⚠️', '🎯', '🚀', '📚', '🗂️', '💬', '🔒',
  '📁', '📄', '📋', '🧭', '🛠️', '⚙️', '🐛', '🔍',
  '🎨', '🧩', '📦', '🏁', '⭐', '❤️', '🔥', '🌱',
  '🏠', '👥', '🤝', '💰', '🧾', '📣', '🎉', '☕',
]

type IconPickerProps = {
  page: TreePage
  onDone: () => void
}

/**
 * Trocar o ícone de uma página: uma grade de emojis comuns e o campo "Outro
 * emoji" para colar ou digitar qualquer um. O handoff não desenha um
 * seletor; segue o visual do menu (2b).
 */
export function IconPicker({ page, onDone }: IconPickerProps) {
  const { register, error, onSubmit, choose } = usePageIconForm({
    page,
    onDone,
  })

  return (
    <div className="flex flex-col gap-2 px-1.5 pb-1 md:p-1">
      <div className="grid grid-cols-8 gap-0.5">
        {EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            aria-label={`Usar ${emoji}`}
            aria-pressed={emoji === page.icon}
            onClick={() => choose(emoji)}
            className={`hover:bg-hover grid aspect-square cursor-pointer place-items-center rounded-md text-[22px] md:text-lg ${emoji === page.icon ? 'bg-active' : ''}`}
          >
            {emoji}
          </button>
        ))}
      </div>

      <form
        noValidate
        onSubmit={onSubmit}
        className="border-line flex flex-col gap-1 border-t pt-2"
      >
        <label className="flex items-center gap-2 text-[13px]">
          <span className="text-fg2 shrink-0">Outro emoji</span>
          <input
            {...register('icon')}
            autoComplete="off"
            enterKeyHint="done"
            aria-invalid={error ? true : undefined}
            placeholder="Cole aqui"
            className={`bg-bg text-fg placeholder:text-fg3 h-9 min-w-0 flex-1 rounded-[7px] border px-2.5 text-base outline-none md:h-8 ${error ? 'border-danger' : 'border-line focus:border-accent'}`}
          />
        </label>
        {error && (
          <p role="alert" className="text-danger m-0 text-[12.5px]">
            {error}
          </p>
        )}
      </form>
    </div>
  )
}
