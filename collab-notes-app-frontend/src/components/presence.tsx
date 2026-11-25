import type { CSSProperties, ReactNode } from 'react'

/**
 * Presença do handoff (README, "Paleta de presença"): 10 matizes, cada
 * pessoa numa cor; no claro oklch(0.56 0.16 H) com texto branco, no escuro
 * oklch(0.8 0.12 H) com texto escuro. A cor vem do id da pessoa
 * (`paleta[hash(id) % 10]`), então não muda entre visitas nem entre telas.
 */
export const PRESENCE_HUES = [
  25, 60, 95, 135, 165, 200, 240, 275, 310, 345,
] as const

export function presenceHue(id: string) {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return PRESENCE_HUES[Math.abs(hash) % PRESENCE_HUES.length]
}

const hueStyle = (hue: number) => ({ '--hue': hue }) as CSSProperties

// Cor e texto da pessoa nos dois temas
const PERSON_BG =
  'bg-[oklch(0.56_0.16_var(--hue))] text-white dark:bg-[oklch(0.8_0.12_var(--hue))] dark:text-[oklch(0.18_0.01_195)]'

export function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? parts[parts.length - 1][0] : ''
  return (first + last).toUpperCase()
}

type PresenceAvatarProps = {
  name: string
  hue: number
  /** 28 na barra da página; 24 em listas */
  size?: 24 | 28
  /** Anel na cor do fundo, para separar os avatares de uma pilha */
  ring?: boolean
}

/** Avatar com iniciais: o back-end não guarda foto. */
export function PresenceAvatar({
  name,
  hue,
  size = 28,
  ring = true,
}: PresenceAvatarProps) {
  return (
    <span
      title={name}
      style={hueStyle(hue)}
      className={`${PERSON_BG} ${ring ? 'ring-bg ring-2' : ''} grid shrink-0 place-items-center rounded-full font-semibold ${
        size === 28 ? 'size-7 text-[11px]' : 'size-6 text-[10px]'
      }`}
    >
      {initials(name)}
    </span>
  )
}

/** Pilha de avatares: sobreposição de −6px, anel de 2px na cor do fundo. */
export function AvatarStack({ children }: { children: ReactNode }) {
  return <span className="flex -space-x-1.5">{children}</span>
}

/** O "+2" no fim de uma pilha: quantas pessoas não couberam. */
export function AvatarOverflow({ count }: { count: number }) {
  return (
    <span
      title={`Mais ${count}`}
      className="bg-hover text-fg2 ring-bg grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-semibold ring-2"
    >
      +{count}
    </span>
  )
}

type PresenceCursorProps = {
  name: string
  hue: number
  /** Rótulo abaixo da barra, quando em cima ele cobriria outro rótulo */
  labelBelow?: boolean
}

/** Cursor de outra pessoa no texto: barra de 2px com o nome no rótulo. */
export function PresenceCursor({
  name,
  hue,
  labelBelow = false,
}: PresenceCursorProps) {
  return (
    <span
      style={hueStyle(hue)}
      className="relative mx-px inline-block h-[1.2em] w-0.5 bg-[oklch(0.56_0.16_var(--hue))] align-[-0.2em] dark:bg-[oklch(0.8_0.12_var(--hue))]"
    >
      <span
        className={`${PERSON_BG} absolute -left-px ${labelBelow ? 'top-full rounded-[0_4px_4px_4px]' : 'bottom-full rounded-[4px_4px_4px_0]'} px-1.5 py-0.75 text-[11px] leading-none font-semibold whitespace-nowrap`}
      >
        {name}
      </span>
    </span>
  )
}

type PresenceSelectionProps = { hue: number; children: ReactNode }

/** Trecho selecionado por outra pessoa: a cor dela a 24%. */
export function PresenceSelection({ hue, children }: PresenceSelectionProps) {
  return (
    <span
      style={hueStyle(hue)}
      className="bg-[color-mix(in_oklch,oklch(0.56_0.16_var(--hue))_24%,transparent)] dark:bg-[color-mix(in_oklch,oklch(0.8_0.12_var(--hue))_24%,transparent)]"
    >
      {children}
    </span>
  )
}
