export type Role = 'owner' | 'editor' | 'viewer'

/** Nome de cada papel na interface (o viewer aparece como "Leitor"). */
export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner',
  editor: 'Editor',
  viewer: 'Leitor',
}

// Selo com caixa: owner preenchido, editor contornado, leitor tracejado
const BADGE: Record<Role, string> = {
  owner: 'bg-fg text-bg border-fg border',
  editor: 'border-fg3 border',
  viewer: 'border-fg3 border border-dashed',
}

/** Papel num selo de caixa (raio 5, 11px). */
export function RoleBadge({
  value,
  className = '',
}: {
  value: Role
  className?: string
}) {
  return (
    <span
      className={`${BADGE[value]} rounded-[5px] px-1.75 py-0.5 text-[11px] leading-[normal] font-medium ${className}`}
    >
      {ROLE_LABELS[value]}
    </span>
  )
}

/** Papel em texto discreto, o mesmo em todas as telas. */
export function RoleLabel({
  role,
  className = '',
}: {
  role: Role
  className?: string
}) {
  return (
    <span className={`text-fg3 text-[12px] ${className}`}>
      {ROLE_LABELS[role]}
    </span>
  )
}
