import { type ComponentProps, type ReactNode, useId } from 'react'

export type TextFieldProps = Omit<ComponentProps<'input'>, 'id'> & {
  label: string
  /** Orientação fixa sob o campo (ex.: "De 6 a 72 caracteres") */
  hint?: ReactNode
  /** Motivo do erro: substitui a orientação e marca o campo */
  error?: ReactNode
  /** Elemento dentro do campo, à direita (ex.: Mostrar/Ocultar) */
  trailing?: ReactNode
}

/**
 * Campo das telas de formulário (handoff: telas fora do app). Rótulo de 13px
 * acima, campo de 44px com raio 8, texto de 15px; foco com borda accent, erro
 * com borda danger e a mensagem de 12,5px abaixo, ligada por aria-describedby.
 */
export function TextField({
  label,
  hint,
  error,
  trailing,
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
          'flex h-11 items-center gap-2 rounded-lg border bg-surface pr-1.5 pl-3',
          error ? 'border-danger' : 'border-line focus-within:border-accent',
        ].join(' ')}
      >
        <input
          {...input}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className="text-fg placeholder:text-fg3 h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none disabled:cursor-not-allowed"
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
