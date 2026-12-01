import { ROLE_LABELS, type Role } from '@/components/role-label'
import { Select, type SelectOption } from '@/components/ui/select'

const VARIANTS = {
  row: 'h-10 rounded-lg bg-surface text-sm md:h-7.5 md:rounded-[7px] md:text-[13px]',
  form: 'h-11 w-full rounded-lg bg-bg text-sm md:h-9 md:w-auto md:rounded-[7px] md:text-[13px]',
} as const

const OPTIONS: SelectOption<Role>[] = (
  ['owner', 'editor', 'viewer'] as const
).map((role) => ({ value: role, label: ROLE_LABELS[role] }))

/**
 * Seletor de papel (Owner, Editor, Leitor) com a cara do handoff (3l): o
 * nome e uma seta de 10px. A lista aberta é a dos menus do app (Select).
 */
export function RoleSelect({
  variant,
  value,
  onChange,
  className = '',
  'aria-label': label,
}: {
  /** row: na linha do membro (30px); form: no Adicionar membro (36px) */
  variant: 'row' | 'form'
  value: Role
  onChange: (role: Role) => void
  className?: string
  'aria-label': string
}) {
  return (
    <Select
      aria-label={label}
      value={value}
      onChange={onChange}
      options={OPTIONS}
      triggerClassName={VARIANTS[variant]}
      className={className}
    />
  )
}
