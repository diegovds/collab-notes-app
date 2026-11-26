import type { ComponentProps } from 'react'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'inverse'
/**
 * sm 32 (barra) · md 34 (modais) · action 40 (telas de sistema e link
 * inválido) · lg 44 (formulários e celular) · xl 46 (landing)
 */
type ButtonSize = 'sm' | 'md' | 'action' | 'lg' | 'xl'

type ButtonStyle = {
  variant?: ButtonVariant
  size?: ButtonSize
  block?: boolean
  className?: string
}

type ButtonProps = ComponentProps<'button'> & ButtonStyle

// Tipos de botão do handoff (README, "Botões")
const VARIANTS = {
  primary: 'bg-accent text-accent-fg font-semibold',
  secondary: 'border border-line bg-surface text-fg font-medium',
  ghost: 'bg-transparent text-fg2 font-medium hover:bg-hover',
  danger: 'bg-danger text-surface font-semibold',
  // Ação em faixa colorida (Restaurar na faixa da lixeira)
  inverse: 'bg-fg text-bg font-semibold',
} as const

const SIZES = {
  sm: 'h-8 rounded-[7px] px-3 text-[13px]',
  md: 'h-[34px] rounded-[7px] px-4 text-[13px]',
  action: 'h-10 rounded-lg px-4.5 text-sm',
  lg: 'h-11 rounded-lg px-4 text-[14.5px]',
  xl: 'h-[46px] rounded-[9px] px-5.5 text-[15px]',
} as const

/**
 * Classes do botão, para usar também num link com cara de botão
 * (`<Link className={buttonClass({ size: 'lg' })}>`).
 */
export function buttonClass({
  variant = 'primary',
  size = 'md',
  block = false,
  className = '',
}: ButtonStyle = {}) {
  return [
    'inline-flex cursor-pointer items-center justify-center gap-2 disabled:cursor-not-allowed',
    VARIANTS[variant],
    SIZES[size],
    block ? 'w-full' : '',
    className,
  ].join(' ')
}

export function Button({
  variant,
  size,
  block,
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      {...props}
      className={buttonClass({ variant, size, block, className })}
    />
  )
}
