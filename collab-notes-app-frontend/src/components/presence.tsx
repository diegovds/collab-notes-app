import type { CSSProperties, ReactNode } from 'react'

/**
 * Presença do handoff (README, "Paleta de presença"): 10 matizes, cada
 * pessoa numa cor; no claro oklch(0.56 0.16 H) com texto branco, no escuro
 * oklch(0.8 0.12 H) com texto escuro (variáveis --presence-* em
 * globals.css). A cor vem do id da pessoa (`paleta[hash(id) % 10]`), então
 * não muda entre visitas nem entre telas. Com mais pessoas que cores, as
 * cores se repetem: quem diferencia é o nome.
 */
export const PRESENCE_HUES = [
  25, 60, 95, 135, 165, 200, 240, 275, 310, 345,
] as const

export function presenceHue(id: string) {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return PRESENCE_HUES[Math.abs(hash) % PRESENCE_HUES.length]
}

/** A cor da pessoa, já na variante do tema atual (CSS). */
export const presenceColor = (hue: number) =>
  `oklch(var(--presence-l) var(--presence-c) ${hue})`

/** O trecho que a pessoa selecionou: a cor dela a 24%. */
export const presenceSelectionColor = (hue: number) =>
  `color-mix(in oklch, ${presenceColor(hue)} 24%, transparent)`

/** Avatar: 24 (listas, celular), 28 (barra da página), 32 (Membros), 56 (Perfil). */
export type AvatarSize = 24 | 28 | 32 | 56

const AVATAR_SIZES: Record<AvatarSize, string> = {
  24: 'size-6 text-[10px]',
  28: 'size-7 text-[11px]',
  32: 'size-8 text-xs',
  56: 'size-14 text-xl',
}

/** A cor da pessoa numa variável CSS (`--person`), para fundos e etiquetas. */
export const personStyle = (hue: number) =>
  ({ '--person': presenceColor(hue) }) as CSSProperties

// Fundo na cor da pessoa e o texto que contrasta com ela nos dois temas
export const PERSON_BG = 'bg-(--person) text-(--presence-fg)'

export function initials(name: string) {
  // Convidado com apelido (T12): "Ana · Convidado" → "A"
  const parts = name.split(' · ')[0].trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? parts[parts.length - 1][0] : ''
  return (first + last).toUpperCase()
}

type PresenceAvatarProps = {
  name: string
  hue: number
  size?: AvatarSize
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
      style={personStyle(hue)}
      className={`${PERSON_BG} ${ring ? 'ring-bg ring-2' : ''} grid shrink-0 place-items-center rounded-full font-semibold ${AVATAR_SIZES[size]}`}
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
export function AvatarOverflow({
  count,
  size = 28,
}: {
  count: number
  size?: 24 | 28
}) {
  return (
    <span
      title={`Mais ${count}`}
      className={`bg-hover text-fg2 ring-bg grid shrink-0 place-items-center rounded-full font-semibold ring-2 ${
        size === 28 ? 'size-7 text-[11px]' : 'size-6 text-[10px]'
      }`}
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
  /** Versão grande, para texto de título (landing) */
  large?: boolean
}

/** Cursor de outra pessoa no texto: barra de 2px com o nome no rótulo. */
export function PresenceCursor({
  name,
  hue,
  labelBelow = false,
  large = false,
}: PresenceCursorProps) {
  return (
    <span
      style={personStyle(hue)}
      className={`relative mx-px inline-block h-[1.2em] bg-(--person) align-[-0.2em] ${large ? 'w-0.75' : 'w-0.5'}`}
    >
      <span
        className={`${PERSON_BG} absolute -left-px ${labelBelow ? 'top-full rounded-[0_4px_4px_4px]' : 'bottom-full rounded-[4px_4px_4px_0]'} ${large ? 'px-2 py-1 text-[13px] tracking-normal md:text-[15px]' : 'px-1.5 py-0.75 text-[11px]'} leading-none font-semibold whitespace-nowrap`}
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
    <span style={{ backgroundColor: presenceSelectionColor(hue) }}>
      {children}
    </span>
  )
}
