import { type ComponentProps, type ReactNode, useId } from 'react'

export type TextFieldProps = Omit<ComponentProps<'input'>, 'id'> & {
  label: string
  /** Orientação fixa sob o campo (ex.: "De 6 a 72 caracteres") */
  hint?: ReactNode
  /** Motivo do erro: substitui a orientação e marca o campo */
  error?: ReactNode
  /** Elemento dentro do campo, à direita (ex.: Mostrar/Ocultar) */
  trailing?: ReactNode
  /** Campo de modal (38px, raio 7, fundo da tela) em vez do de 44px */
  compact?: boolean
}

/**
 * Campo das telas de formulário (handoff: telas fora do app). Rótulo de 13px
 * acima, campo de 44px com raio 8, texto de 15px (`compact`: o campo dos modais); foco com borda accent, erro
 * com borda danger e a mensagem de 12,5px abaixo, ligada por aria-describedby.
 */
export function TextField({
  label,
  hint,
  error,
  trailing,
  compact = false,
  className = '',
  ...input
}: TextFieldProps) {
  const id = useId()
  const messageId = `${id}-message`
  const message = error ?? hint

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-fg text-[13px] font-medium">
        {label}
      </label>
      <div
        className={[
          'flex items-center gap-2 border pr-1.5 pl-3',
          compact ? 'bg-bg h-9.5 rounded-[7px]' : 'bg-surface h-11 rounded-lg',
          error ? 'border-danger' : 'border-line focus-within:border-accent',
        ].join(' ')}
      >
        <input
          {...input}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={`text-fg placeholder:text-fg3 h-full min-w-0 flex-1 bg-transparent outline-none disabled:cursor-not-allowed ${compact ? 'text-sm' : 'text-[15px]'}`}
        />
        {trailing}
      </div>
      {message && (
        <p
          id={messageId}
          className={`text-[12.5px] leading-[1.45] ${error ? 'text-danger' : 'text-fg3'}`}
        >
          {message}
        </p>
      )}
    </div>
  )
}
