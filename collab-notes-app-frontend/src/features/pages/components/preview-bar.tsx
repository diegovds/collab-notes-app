import { versionMoment } from '../version-format'

type PreviewBarProps = {
  /** Quando a versão foi gravada (undefined enquanto a lista não chega) */
  createdAt?: string
  /** Editor e owner restauram; o leitor vê o botão desabilitado (3e) */
  canRestore: boolean
  onBack: () => void
  onRestore: () => void
}

/**
 * A faixa da prévia (T10, handoff 3b e 3e): qual versão está à mostra,
 * somente leitura, "Voltar à versão atual" e "Restaurar como cópia".
 */
export function PreviewBar({
  createdAt,
  canRestore,
  onBack,
  onRestore,
}: PreviewBarProps) {
  return (
    <div className="bg-accent-soft border-line flex shrink-0 flex-wrap items-center gap-x-2.5 gap-y-1.5 border-b py-2.25 pr-4 pl-4 text-[13.5px] md:pl-6">
      <span className="min-w-0 flex-1 basis-40">
        <strong className="font-semibold">
          Prévia{createdAt ? `: ${versionMoment(createdAt)}` : ''}
        </strong>
        <span className="text-fg2"> · somente leitura</span>
      </span>
      <button
        type="button"
        onClick={onBack}
        className="text-fg h-7.5 cursor-pointer rounded-[7px] px-2.5 text-[13px] font-medium underline underline-offset-3"
      >
        Voltar à versão atual
      </button>
      {canRestore ? (
        <button
          type="button"
          onClick={onRestore}
          className="bg-accent text-accent-fg h-7.5 cursor-pointer rounded-[7px] px-3.5 text-[13px] font-semibold"
        >
          Restaurar como cópia
        </button>
      ) : (
        <span className="flex items-center gap-2">
          <span className="text-fg2 text-xs">
            Somente editores podem restaurar
          </span>
          <button
            type="button"
            disabled
            className="border-fg3 text-fg3 h-7.5 cursor-not-allowed rounded-[7px] border border-dashed px-3 text-[13px] font-medium"
          >
            Restaurar como cópia
          </button>
        </span>
      )}
    </div>
  )
}
