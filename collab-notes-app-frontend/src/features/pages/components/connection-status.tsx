import type { ConnectionStatus as Status } from '../hooks/use-collab'

const LABELS: Record<Status, string> = {
  connecting: 'Conectando…',
  synced: 'Sincronizado',
}

/**
 * O estado da conexão em tempo real (handoff, "Conexão"): ponto --ok em
 * Sincronizado, anel --fg3 em Conectando…. Sem conexão e Reconectando…
 * entram na parte 4b.
 */
export function ConnectionStatus({ status }: { status: Status }) {
  return (
    <span
      role="status"
      className="text-fg2 flex shrink-0 items-center gap-1.75 font-mono text-[11px]"
    >
      <span
        aria-hidden="true"
        className={`size-1.75 rounded-full ${
          status === 'synced' ? 'bg-ok' : 'border-fg3 border-[1.5px]'
        }`}
      />
      {LABELS[status]}
    </span>
  )
}
