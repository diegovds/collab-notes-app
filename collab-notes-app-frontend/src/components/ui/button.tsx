import type { ComponentProps } from 'react'

type ButtonProps = ComponentProps<'button'> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  /** sm 32 (barra) · md 34 (modais) · lg 44 (formulários e celular) */
  size?: 'sm' | 'md' | 'lg'
  block?: boolean
}

// Tipos de botão do handoff (README, "Botões")
const VARIANTS = {
  primary: 'bg-accent text-accent-fg font-semibold',
  secondary: 'border border-line bg-surface text-fg font-medium',
  ghost: 'bg-transparent text-fg2 font-medium hover:bg-hover',
  danger: 'bg-danger text-surface font-semibold',
} as const

const SIZES = {
  sm: 'h-8 rounded-[7px] px-3 text-[13px]',
  md: 'h-[34px] rounded-[7px] px-4 text-[13px]',
  lg: 'h-11 rounded-lg px-4 text-[14.5px]',
} as const

export function Button({
  variant = 'primary',
  size = 'md',
  block = false,
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      {...props}
      className={[
        'inline-flex cursor-pointer items-center justify-center gap-2 disabled:cursor-not-allowed',
        VARIANTS[variant],
        SIZES[size],
        block ? 'w-full' : '',
        className,
      ].join(' ')}
    />
  )
}
