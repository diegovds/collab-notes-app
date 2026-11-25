export type Role = 'owner' | 'editor' | 'viewer'

/** Nome de cada papel na interface (o viewer aparece como "Leitor"). */
export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner',
  editor: 'Editor',
  viewer: 'Leitor',
}

/** Papel em Space Mono maiúsculo, o mesmo selo em todas as telas. */
export function RoleLabel({
  role,
  className = '',
}: {
  role: Role
  className?: string
}) {
  return (
    <span
      className={`text-fg3 font-mono text-[10.5px] tracking-[.05em] uppercase ${className}`}
    >
      {ROLE_LABELS[role]}
    </span>
  )
}
