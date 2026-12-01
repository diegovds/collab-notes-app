import {
  PERSON_BG,
  PresenceAvatar,
  personStyle,
  presenceHue,
} from '@/components/presence'
import { ROLE_LABELS, type Role } from '@/components/role-label'
import { Skeleton } from '@/components/ui/skeleton'
import { firstNameOf, useLiveChange } from '@/hooks/use-live-changes'
import {
  LAST_OWNER_REASON,
  type Member,
  type MemberRowRules,
  memberSince,
} from '../member-rules'
import { RoleSelect } from './role-select'

/** As colunas do handoff (3l): Pessoa, Papel, Desde e a ação. */
export const MEMBER_COLUMNS =
  'md:grid md:grid-cols-[minmax(0,1fr)_140px_100px_210px] md:gap-4'

const ROW = `${MEMBER_COLUMNS} border-line flex flex-col gap-2.5 border-t px-3.5 py-3 max-md:first:border-t-0 md:items-center md:px-4.5`

type MemberRowProps = {
  member: Member
  isMe: boolean
  rules: MemberRowRules
  onChangeRole: (role: Role) => void
  onAction: () => void
}

/**
 * Uma pessoa em Membros (T14). Desktop: linha de tabela. Celular (6n): o
 * nome em cima e, embaixo, o papel e a ação.
 * Ação proibida fica desabilitada (borda tracejada) com o motivo ao lado.
 */
export function MemberRow({
  member,
  isMe,
  rules,
  onChangeRole,
  onAction,
}: MemberRowProps) {
  const { action } = rules
  // Adicionada ou com o papel mudado por outro owner agora (3l): fundo a 8%
  // da cor de quem mudou e a etiqueta, por alguns segundos
  const live = useLiveChange(`member:${member.userId}`)
  const liveHue = live && presenceHue(live.actorId)

  return (
    <li
      className={ROW}
      style={
        liveHue
          ? {
              ...personStyle(liveHue),
              background: 'color-mix(in oklch, var(--person) 8%, transparent)',
            }
          : undefined
      }
    >
      <div className="flex min-w-0 items-center gap-3">
        <PresenceAvatar
          name={member.name}
          hue={presenceHue(member.userId)}
          size={32}
          ring={false}
        />
        <div className="flex min-w-0 flex-col">
          <span className="flex min-w-0 items-center gap-2 text-[15px] font-medium md:text-sm/[normal]">
            <span className="truncate">{member.name}</span>
            {isMe && (
              <span className="text-fg3 shrink-0 font-mono text-[10px] font-normal uppercase">
                você
              </span>
            )}
            {live && (
              <span
                className={`${PERSON_BG} shrink-0 truncate rounded-full px-1.75 py-0.5 text-[11px] font-semibold`}
              >
                {firstNameOf(live.actorName)}{' '}
                {live.kind === 'added' ? 'adicionou' : 'mudou o papel'} agora
              </span>
            )}
          </span>
          <span className="text-fg3 truncate text-[13px]">{member.email}</span>
          {/* No celular não há coluna Desde (6n), mas o brief pede a data */}
          <span className="text-fg3 text-[13px] md:hidden">
            desde {memberSince(member.createdAt)}
          </span>
        </div>
      </div>

      {/* No celular, papel e ação ficam juntos embaixo, alinhados ao nome */}
      <div className="flex flex-wrap items-start gap-2 pl-11 md:contents">
        <div className="flex items-center">
          {rules.role === 'select' && (
            <RoleSelect
              variant="row"
              aria-label={`Papel de ${member.name}`}
              value={member.role}
              onChange={(event) => onChangeRole(event.target.value as Role)}
            />
          )}
          {rules.role === 'locked' && (
            <span
              title={LAST_OWNER_REASON}
              className="border-fg3 text-fg3 inline-flex h-10 cursor-not-allowed items-center rounded-lg border border-dashed px-3 text-sm font-medium md:h-7.5 md:rounded-[7px] md:px-2.5 md:text-[13px]"
            >
              {ROLE_LABELS[member.role]}
            </span>
          )}
          {rules.role === 'text' && (
            <span className="text-fg2 inline-flex h-10 items-center text-sm md:h-auto md:text-[13.5px]">
              {ROLE_LABELS[member.role]}
            </span>
          )}
        </div>

        <span className="text-fg2 hidden text-[13px] md:block">
          {memberSince(member.createdAt)}
        </span>

        <div className="flex flex-col items-start gap-1 md:items-end">
          {action && !action.disabledReason && (
            <button
              type="button"
              onClick={onAction}
              className="text-danger hover:bg-danger-soft h-10 cursor-pointer rounded-lg px-3 text-sm font-medium md:h-7.5 md:rounded-[7px] md:px-2.5 md:text-[13px]"
            >
              {action.kind === 'leave' ? 'Sair do workspace' : 'Remover'}
            </button>
          )}
          {action?.disabledReason && (
            <>
              <button
                type="button"
                disabled
                className="border-fg3 text-fg3 h-10 cursor-not-allowed rounded-lg border border-dashed px-3 text-sm font-medium md:h-7.5 md:rounded-[7px] md:px-2.5 md:text-[13px]"
              >
                Sair do workspace
              </button>
              <span className="text-fg2 text-[11.5px] leading-[1.35] md:text-right">
                {action.disabledReason}
              </span>
            </>
          )}
        </div>
      </div>
    </li>
  )
}

/** Uma linha carregando, com as mesmas medidas de uma pessoa. */
export function MemberRowSkeleton() {
  return (
    <li aria-hidden="true" className={ROW}>
      <div className="flex min-w-0 items-center gap-3">
        <Skeleton width={32} height={32} className="shrink-0 rounded-full" />
        <div className="flex min-w-0 flex-col">
          <span className="text-[15px] md:text-sm/[normal]">
            <Skeleton width="12ch" />
          </span>
          <span className="text-[13px]">
            <Skeleton width="18ch" />
          </span>
          <span className="text-[13px] md:hidden">
            <Skeleton width="13ch" />
          </span>
        </div>
      </div>
      <div className="flex flex-wrap items-start gap-2 pl-11 md:contents">
        <div className="flex items-center">
          <Skeleton width={72} className="h-10! md:h-7.5!" />
        </div>
        <span className="hidden text-[13px] md:block">
          <Skeleton width="8ch" />
        </span>
        <span />
      </div>
    </li>
  )
}
