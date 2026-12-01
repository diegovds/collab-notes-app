'use client'

import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import {
  addMonths,
  dayForKey,
  dayKey,
  dayLabel,
  displayDateTime,
  fromKey,
  monthCells,
  monthLabel,
  pad,
  splitValue,
  startOfMonth,
  toValue,
} from '@/lib/calendar'
import { FloatingPanel, useFloatingPanel } from './floating-panel'

/*
 * O valor é o mesmo de um <input type="datetime-local">: "2026-12-20T18:00",
 * na hora local, ou "" sem data. Assim quem usa (schema, envio) não muda.
 * As contas de data ficam em lib/calendar.ts.
 */

const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
/** Hora ao escolher o dia sem hora ainda (a mesma do exemplo do brief) */
const DEFAULT_TIME = '18:00'

type DateTimePickerProps = {
  value: string
  onChange: (value: string) => void
  'aria-label': string
  placeholder?: string
  invalid?: boolean
  disabled?: boolean
}

/**
 * Data e hora com calendário do app, no lugar do datetime-local nativo
 * (Compartilhar, validade do link). Dias passados ficam desligados. No
 * celular, o calendário vira uma folha no rodapé.
 *
 * Teclado no calendário: setas andam um dia (ou uma semana), PageUp e
 * PageDown um mês, Home e End o começo e o fim da semana, Enter escolhe.
 */
export function DateTimePicker({
  value,
  onChange,
  placeholder = 'Escolher data',
  invalid = false,
  disabled = false,
  'aria-label': label,
}: DateTimePickerProps) {
  const panel = useFloatingPanel()
  const gridRef = useRef<HTMLDivElement>(null)
  const { date, hour, minute } = splitValue(value)
  const today = dayKey(new Date())
  const [focused, setFocused] = useState(date || today)
  const [hourText, setHourText] = useState(hour)
  const [minuteText, setMinuteText] = useState(minute)
  const view = startOfMonth(fromKey(focused))

  // Abriu: começa no dia escolhido (ou hoje) e põe o foco nele. Só ao
  // abrir: depois, o foco é de quem usa o teclado
  // biome-ignore lint/correctness/useExhaustiveDependencies: roda só quando abre
  useEffect(() => {
    if (!panel.open) return
    const start = date && date >= today ? date : today
    setFocused(start)
    setHourText(hour)
    setMinuteText(minute)
    requestAnimationFrame(() =>
      gridRef.current
        ?.querySelector<HTMLButtonElement>(`[data-day="${start}"]`)
        ?.focus(),
    )
  }, [panel.open])

  const commit = (nextDate: string, nextHour: string, nextMinute: string) => {
    const next = toValue(nextDate, nextHour, nextMinute)
    if (next) onChange(next)
  }

  const pick = (key: string) => {
    if (key < today) return
    const [h, m] =
      hourText && minuteText ? [hourText, minuteText] : DEFAULT_TIME.split(':')
    setHourText(pad(Number(h)))
    setMinuteText(pad(Number(m)))
    setFocused(key)
    commit(key, h, m)
  }

  const moveFocus = (next: Date) => {
    const key = dayKey(next)
    setFocused(key)
    requestAnimationFrame(() =>
      gridRef.current
        ?.querySelector<HTMLButtonElement>(`[data-day="${key}"]`)
        ?.focus(),
    )
  }

  const onGridKeyDown = (event: KeyboardEvent) => {
    const next = dayForKey(event.key, fromKey(focused))
    if (!next) return
    event.preventDefault()
    moveFocus(next)
  }

  const cells = monthCells(view)
  const canGoBack = view > startOfMonth(new Date())

  return (
    <span className="relative inline-flex">
      <button
        ref={panel.anchorRef}
        type="button"
        aria-label={value ? `${label}: ${displayDateTime(value)}` : label}
        aria-haspopup="dialog"
        aria-expanded={panel.open}
        aria-controls={panel.id}
        aria-invalid={invalid ? true : undefined}
        data-value={value}
        disabled={disabled}
        popoverTarget={panel.id}
        className={`bg-bg flex h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 font-mono text-[13px] outline-none disabled:cursor-not-allowed md:h-8 md:rounded-[7px] md:px-2.5 md:text-[12.5px] ${value ? 'text-fg' : 'text-fg3'} ${invalid ? 'border-danger' : 'border-line focus-visible:border-accent'}`}
      >
        <CalendarIcon />
        {value ? displayDateTime(value) : placeholder}
      </button>

      <FloatingPanel
        state={panel}
        role="dialog"
        aria-label={label}
        className="md:w-70 md:p-3"
      >
        <div className="flex items-center justify-between pb-2">
          <NavButton
            label="Mês anterior"
            disabled={!canGoBack}
            onClick={() => setFocused(dayKey(addMonths(view, -1)))}
            d="M6.5 2.5L3.5 5l3 2.5"
          />
          <span aria-live="polite" className="text-sm font-semibold">
            {monthLabel(view)}
          </span>
          <NavButton
            label="Próximo mês"
            onClick={() => setFocused(dayKey(addMonths(view, 1)))}
            d="M3.5 2.5L6.5 5l-3 2.5"
          />
        </div>

        {/* biome-ignore lint/a11y/useSemanticElements: grade de dias (CSS grid); um fieldset não serve de grid em todos os navegadores */}
        <div
          ref={gridRef}
          role="group"
          aria-label={monthLabel(view)}
          onKeyDown={onGridKeyDown}
          className="grid grid-cols-7 gap-0.5"
        >
          {WEEKDAYS.map((day, index) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: as iniciais se repetem (S, Q); a posição é o dia da semana
              key={index}
              aria-hidden="true"
              className="text-fg3 flex h-7 items-center justify-center font-mono text-[10.5px]"
            >
              {day}
            </span>
          ))}
          {cells.map((cell, index) => {
            if (!cell) {
              // biome-ignore lint/suspicious/noArrayIndexKey: vãos antes do dia 1, sem identidade própria
              return <span key={`gap-${index}`} />
            }
            const key = dayKey(cell)
            const past = key < today
            const isSelected = key === date
            return (
              <button
                key={key}
                type="button"
                data-day={key}
                tabIndex={key === focused ? 0 : -1}
                aria-label={dayLabel(cell)}
                aria-pressed={isSelected}
                aria-disabled={past || undefined}
                aria-current={key === today ? 'date' : undefined}
                onClick={() => pick(key)}
                onFocus={() => setFocused(key)}
                className={`flex h-10 items-center justify-center rounded-[7px] text-[13.5px] outline-none md:h-8 md:text-[13px] ${
                  isSelected
                    ? 'bg-accent text-accent-fg font-semibold'
                    : past
                      ? 'text-fg3 cursor-not-allowed opacity-50'
                      : 'hover:bg-hover cursor-pointer'
                } ${key === today && !isSelected ? 'text-accent font-semibold' : ''} focus-visible:ring-accent focus-visible:ring-2`}
              >
                {cell.getDate()}
              </button>
            )
          })}
        </div>

        <div className="border-line mt-3 flex items-center gap-2 border-t pt-3">
          <span className="text-fg2 flex-1 text-[13px]">Hora</span>
          <TimeInput
            label="Hora"
            value={hourText}
            max={23}
            onChange={(text) => {
              setHourText(text)
              commit(date, text, minuteText)
            }}
          />
          <span aria-hidden="true" className="text-fg3 font-mono">
            :
          </span>
          <TimeInput
            label="Minutos"
            value={minuteText}
            max={59}
            onChange={(text) => {
              setMinuteText(text)
              commit(date, hourText, text)
            }}
          />
        </div>

        <div className="mt-3 flex justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onChange('')
              setHourText('')
              setMinuteText('')
            }}
            className="bg-hover text-fg hover:bg-active h-10 cursor-pointer rounded-[7px] px-3 text-[13px] font-medium md:h-8"
          >
            Limpar
          </button>
          <button
            type="button"
            onClick={panel.hide}
            className="bg-accent text-accent-fg h-10 cursor-pointer rounded-[7px] px-4 text-[13px] font-semibold md:h-8"
          >
            Concluir
          </button>
        </div>
      </FloatingPanel>
    </span>
  )
}

/** Hora ou minutos: dois dígitos, setas sobem e descem, completa com zero. */
function TimeInput({
  label,
  value,
  max,
  onChange,
}: {
  label: string
  value: string
  max: number
  onChange: (value: string) => void
}) {
  const step = (delta: number) => {
    const n = value === '' ? 0 : Number(value)
    onChange(pad((n + delta + max + 1) % (max + 1)))
  }
  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label={label}
      placeholder="00"
      maxLength={2}
      value={value}
      onChange={(event) => {
        const text = event.target.value.replace(/\D/g, '')
        if (text === '' || Number(text) <= max) onChange(text)
      }}
      onBlur={() => {
        if (value !== '') onChange(pad(Number(value)))
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault()
          step(event.key === 'ArrowUp' ? 1 : -1)
        }
      }}
      className="bg-bg border-line text-fg focus:border-accent h-10 w-12 rounded-[7px] border text-center font-mono text-[14px] outline-none md:h-8 md:w-10 md:text-[13px]"
    />
  )
}

function NavButton({
  label,
  d,
  disabled = false,
  onClick,
}: {
  label: string
  d: string
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="text-fg2 hover:bg-hover flex size-10 cursor-pointer items-center justify-center rounded-[7px] disabled:cursor-not-allowed disabled:opacity-40 md:size-7"
    >
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
        <path
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  )
}

function CalendarIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      aria-hidden="true"
      className="text-fg3 shrink-0"
    >
      <rect
        x="1.5"
        y="2.5"
        width="9"
        height="8"
        rx="1.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.1"
      />
      <path
        d="M1.5 5h9M4 1.5v2M8 1.5v2"
        stroke="currentColor"
        strokeWidth="1.1"
      />
    </svg>
  )
}
