'use client'

import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { FloatingPanel, useFloatingPanel } from './floating-panel'

export type SelectOption<T extends string> = { value: T; label: string }

type SelectProps<T extends string> = {
  value: T | ''
  onChange: (value: T) => void
  options: SelectOption<T>[]
  'aria-label': string
  /** Texto enquanto nada foi escolhido (`value` vazio) */
  placeholder?: string
  invalid?: boolean
  disabled?: boolean
  /** Tamanho, fundo e raio do campo (cada tela tem o seu, do handoff) */
  triggerClassName: string
  className?: string
}

/**
 * Seletor do app no lugar do <select> nativo: o campo do handoff (nome e
 * seta de 10px) e a lista com a cara dos menus do app (no celular, uma
 * folha no rodapé). Segue o padrão combobox + listbox de leitor de tela:
 * - fechado: setas, Enter ou espaço abrem;
 * - aberto: setas, Home e End andam; Enter ou espaço escolhem; uma letra
 *   pula para a opção que começa com ela; Esc e Tab fecham; o foco volta
 *   ao campo.
 * O valor também fica em `data-value` no campo.
 */
export function Select<T extends string>({
  value,
  onChange,
  options,
  placeholder = '',
  invalid = false,
  disabled = false,
  triggerClassName,
  className = '',
  'aria-label': label,
}: SelectProps<T>) {
  const panel = useFloatingPanel()
  const listRef = useRef<HTMLDivElement>(null)
  const optionId = useId()
  const selectedIndex = options.findIndex((option) => option.value === value)
  const [active, setActive] = useState(0)
  const selected = options[selectedIndex]

  // Aberta pelo teclado: a opção ativa já foi posta na tecla (abaixo). O
  // efeito de abrir roda depois, e não pode desfazer uma letra digitada no
  // meio do caminho
  const openedByKeyboard = useRef(false)

  // Abriu: a opção escolhida fica ativa e a lista recebe o foco (o
  // navegador não move o foco para um popover sozinho)
  useEffect(() => {
    if (!panel.open) {
      openedByKeyboard.current = false
      return
    }
    if (!openedByKeyboard.current) setActive(Math.max(selectedIndex, 0))
    listRef.current?.focus()
  }, [panel.open, selectedIndex])

  // A ativa sempre visível numa lista que rola
  useEffect(() => {
    if (!panel.open) return
    document
      .getElementById(`${optionId}-${active}`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [panel.open, active, optionId])

  const choose = (index: number) => {
    const option = options[index]
    if (option && option.value !== value) onChange(option.value)
    panel.hide()
  }

  const onTriggerKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setActive(Math.max(selectedIndex, 0))
      openedByKeyboard.current = true
      panel.show()
      // Já aberta (showPopover é síncrono): o foco vai na hora, para a
      // próxima tecla não se perder antes do efeito de abrir
      listRef.current?.focus()
    }
  }

  const onListKeyDown = (event: KeyboardEvent) => {
    const last = options.length - 1
    const move = (index: number) => {
      event.preventDefault()
      setActive(Math.max(0, Math.min(last, index)))
    }
    switch (event.key) {
      case 'ArrowDown':
        return move(active + 1)
      case 'ArrowUp':
        return move(active - 1)
      case 'Home':
        return move(0)
      case 'End':
        return move(last)
      case 'Enter':
      case ' ':
        event.preventDefault()
        return choose(active)
      case 'Tab':
        return panel.hide()
    }
    // Uma letra: a próxima opção que começa com ela
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
      const letter = event.key.toLocaleLowerCase('pt-BR')
      const order = [
        ...options.slice(active + 1),
        ...options.slice(0, active + 1),
      ]
      const next = order.find((option) =>
        option.label.toLocaleLowerCase('pt-BR').startsWith(letter),
      )
      if (next) move(options.indexOf(next))
    }
  }

  return (
    <span className={`relative inline-flex ${className}`}>
      <button
        ref={panel.anchorRef}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={panel.open}
        aria-controls={panel.id}
        aria-invalid={invalid ? true : undefined}
        data-value={value}
        disabled={disabled}
        popoverTarget={panel.id}
        onKeyDown={onTriggerKeyDown}
        className={`${triggerClassName} ${invalid ? 'border-danger' : 'border-line'} ${selected ? 'text-fg' : 'text-fg3'} flex w-full min-w-0 cursor-pointer items-center border pr-7.5 pl-3 text-left font-medium disabled:cursor-not-allowed md:pl-2.5`}
      >
        <span className="truncate">{selected?.label ?? placeholder}</span>
      </button>
      <Chevron />

      <FloatingPanel state={panel} className="min-w-40">
        <div
          ref={listRef}
          role="listbox"
          aria-label={label}
          tabIndex={-1}
          aria-activedescendant={`${optionId}-${active}`}
          onKeyDown={onListKeyDown}
          className="flex max-h-[min(320px,60dvh)] flex-col gap-0.5 overflow-auto outline-none"
        >
          {options.map((option, index) => {
            const isSelected = index === selectedIndex
            return (
              // biome-ignore lint/a11y/useFocusableInteractive: o foco fica na lista (aria-activedescendant), como pede o padrão listbox
              // biome-ignore lint/a11y/useKeyWithClickEvents: o teclado é tratado na lista
              <div
                key={option.value}
                id={`${optionId}-${index}`}
                role="option"
                aria-selected={isSelected}
                onPointerMove={() => setActive(index)}
                onClick={() => choose(index)}
                className={`flex cursor-pointer items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-sm max-md:h-11 max-md:text-[15px] ${index === active ? 'bg-hover' : ''} ${isSelected ? 'font-medium' : ''}`}
              >
                <span className="flex-1 truncate">{option.label}</span>
                <Check visible={isSelected} />
              </div>
            )
          })}
        </div>
      </FloatingPanel>
    </span>
  )
}

function Chevron() {
  return (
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
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Check({ visible }: { visible: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      aria-hidden="true"
      className={`text-accent shrink-0 ${visible ? '' : 'invisible'}`}
    >
      <path
        d="M2.5 6.2l2.3 2.3 4.7-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
