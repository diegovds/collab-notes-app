import type { ConnectionStatus as Status } from '@/lib/collab'

type ConnectionStatusProps = {
  status: Status
  /** Celular: "Sem conexão" curto (a explicação vem numa faixa abaixo) */
  compact?: boolean
  /**
   * No celular, só o ponto quando está tudo bem (página pública, 6m: o topo
   * é apertado). Sem conexão ou reconectando, o texto aparece sempre.
   */
  dotOnlyOnPhone?: boolean
}

/**
 * O estado da conexão em tempo real (handoff, "Conexão"):
 * - Sincronizado: ponto --ok;
 * - Conectando…: anel --fg3;
 * - Salvando…: anel --fg3 enquanto uma edição feita aqui sai para o
 *   servidor (não está no handoff; pedido do usuário);
 * - Sem conexão: pílula --warn-soft, "edições serão enviadas quando voltar";
 * - Reconectando…: pílula --warn-soft com o anel aberto em --warn.
 * A edição nunca trava em nenhum deles.
 */
export function ConnectionStatus({
  status,
  compact = false,
  dotOnlyOnPhone = false,
}: ConnectionStatusProps) {
  const warn = status === 'offline' || status === 'reconnecting'
  const label =
    status === 'offline' && !compact
      ? 'Sem conexão · edições serão enviadas quando voltar'
      : LABELS[status]

  return (
    <span
      role="status"
      className={`flex shrink-0 items-center font-mono text-[11px] ${
        warn
          ? 'bg-warn-soft text-warn gap-2 rounded-full px-2.5 py-1.25'
          : 'text-fg2 gap-1.75'
      }`}
    >
      <span
        aria-hidden="true"
        className={`size-1.75 shrink-0 rounded-full ${DOT[status]}`}
      />
      <span className={dotOnlyOnPhone && !warn ? 'max-md:sr-only' : ''}>
        {label}
      </span>
    </span>
  )
}

const LABELS: Record<Status, string> = {
  connecting: 'Conectando…',
  saving: 'Salvando…',
  synced: 'Sincronizado',
  offline: 'Sem conexão',
  reconnecting: 'Reconectando…',
}

const DOT: Record<Status, string> = {
  connecting: 'border-fg3 border-[1.5px]',
  // Fora do handoff (pedido do usuário): o anel neutro de "Conectando…"
  saving: 'border-fg3 border-[1.5px]',
  synced: 'bg-ok',
  offline: 'bg-warn',
  reconnecting: 'border-warn border-[1.5px] border-r-transparent',
}
