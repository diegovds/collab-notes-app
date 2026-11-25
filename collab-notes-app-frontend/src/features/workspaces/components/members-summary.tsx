import Link from 'next/link'
import {
  AvatarOverflow,
  AvatarStack,
  PresenceAvatar,
  presenceHue,
} from '@/components/presence'
import { Skeleton } from '@/components/ui/skeleton'
import { membersPath } from '@/lib/routes'
import type { MembersSummary as Summary } from '../hooks/use-members-summary'

type MembersSummaryProps = {
  /** undefined na casca estática, antes de ler a URL */
  workspaceId?: string
  /** undefined enquanto carrega */
  summary?: Summary
}

/**
 * Resumo dos membros no Início (T5): os primeiros avatares, a contagem por
 * papel e o atalho para Membros (T14).
 */
export function MembersSummary({ workspaceId, summary }: MembersSummaryProps) {
  return (
    <div className="border-line flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t pt-6">
      <div className="flex min-w-0 items-center gap-3.5">
        {summary ? (
          <AvatarStack>
            {summary.shown.map((member) => (
              <PresenceAvatar
                key={member.userId}
                name={member.name}
                hue={presenceHue(member.userId)}
              />
            ))}
            {summary.hidden > 0 && <AvatarOverflow count={summary.hidden} />}
          </AvatarStack>
        ) : (
          <Skeleton width={28} height={28} className="rounded-full" />
        )}
        <span className="text-fg2 text-sm/[normal]">
          {summary?.text ?? <Skeleton width="28ch" />}
        </span>
      </div>
      {workspaceId && (
        <Link
          href={membersPath(workspaceId)}
          className="text-accent text-sm/[normal] font-medium hover:underline"
        >
          Ver membros
        </Link>
      )}
    </div>
  )
}
