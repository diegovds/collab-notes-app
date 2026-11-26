import { Button } from '@/components/ui/button'
import { timeAgo } from '@/lib/time-ago'

type ReadOnlyBannerProps =
  /** Leitor: "Você tem acesso somente leitura" (fundo --side, cadeado) */
  | { reason: 'viewer' }
  /** Página na lixeira: fundo --danger-soft; Restaurar só para editores */
  | {
      reason: 'trashed'
      archivedAt: string
      onRestore?: () => void
      restoring: boolean
    }

/**
 * A faixa abaixo do topo que explica por que o editor está somente leitura
 * (brief, T6, "Modo leitura"; handoff 1d e 1e).
 */
export function ReadOnlyBanner(props: ReadOnlyBannerProps) {
  if (props.reason === 'viewer') {
    return (
      <div className="bg-side border-line text-fg2 flex shrink-0 items-center gap-2.5 border-b px-4 py-2.5 text-[13.5px] md:px-6">
        <svg
          aria-hidden="true"
          width="14"
          height="14"
          viewBox="0 0 14 14"
          className="text-fg3 shrink-0"
        >
          <rect
            x="3"
            y="6"
            width="8"
            height="6"
            rx="1.2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
          />
          <path
            d="M4.8 6V4.6a2.2 2.2 0 014.4 0V6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
          />
        </svg>
        Você tem acesso somente leitura
      </div>
    )
  }

  return (
    <div className="bg-danger-soft border-line text-fg flex shrink-0 items-center gap-3 border-b py-2.25 pr-4 pl-4 text-[13.5px] md:pl-6">
      <span className="min-w-0 flex-1">
        <strong className="font-semibold">Esta página está na lixeira</strong>
        <span className="text-fg2">
          {' '}
          · arquivada {timeAgo(props.archivedAt)}
        </span>
      </span>
      {props.onRestore && (
        <Button
          variant="inverse"
          size="sm"
          onClick={props.onRestore}
          disabled={props.restoring}
          className="shrink-0"
        >
          {props.restoring ? 'Restaurando…' : 'Restaurar'}
        </Button>
      )}
    </div>
  )
}
