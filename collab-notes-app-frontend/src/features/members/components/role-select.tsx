import type { ComponentProps } from 'react'
import { ROLE_LABELS, type Role } from '@/components/role-label'

type RoleSelectProps = Omit<ComponentProps<'select'>, 'children'> & {
  /** row: na linha do membro (30px); form: no Adicionar membro (36px) */
  variant: 'row' | 'form'
}

const VARIANTS = {
  row: 'h-10 rounded-lg bg-surface text-sm md:h-7.5 md:rounded-[7px] md:text-[13px]',
  form: 'h-11 w-full rounded-lg bg-bg text-sm md:h-9 md:w-auto md:rounded-[7px] md:text-[13px]',
} as const

const ROLES: Role[] = ['owner', 'editor', 'viewer']

/**
 * Seletor de papel (Owner, Editor, Leitor) com a cara do handoff (3l): o
 * nome e uma seta de 10px. É um <select> nativo: teclado e leitor de tela
 * de graça, e no celular abre a lista do sistema.
 */
export function RoleSelect({
  variant,
  className = '',
  ...select
}: RoleSelectProps) {
  return (
    <span className={`relative inline-flex ${className}`}>
      <select
        {...select}
        className={`${VARIANTS[variant]} border-line text-fg w-full cursor-pointer appearance-none border pr-7.5 pl-3 font-medium disabled:cursor-not-allowed md:pl-2.5`}
      >
        {ROLES.map((role) => (
          <option key={role} value={role}>
            {ROLE_LABELS[role]}
          </option>
        ))}
      </select>
      <svg
        width="10"
        height="10"
        viewBox="0 0 10 10"
        aria-hidden="true"
        className="text-fg pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2"
      >
        <path
          d="M2 3.5l3 3 3-3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
    </span>
  )
}
