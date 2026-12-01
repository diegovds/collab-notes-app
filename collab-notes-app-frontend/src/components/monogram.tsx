import { initials } from '@/components/presence'

type MonogramProps = {
  name: string
  /** O workspace atual: preenchido; os outros, contornados */
  selected?: boolean
  /** 30px (32 no celular): topo da barra e Excluir conta; sem: 28, na lista */
  large?: boolean
}

/** O monograma de um workspace (as iniciais do nome numa caixa). */
export function Monogram({
  name,
  selected = false,
  large = false,
}: MonogramProps) {
  return (
    <span
      aria-hidden="true"
      className={[
        'grid shrink-0 place-items-center font-bold',
        large
          ? 'size-8 rounded-lg text-xs md:size-7.5 md:text-[13px]'
          : 'size-7 rounded-[7px] text-[11px]',
        selected ? 'bg-fg text-bg' : 'border-line bg-side text-fg border',
      ].join(' ')}
    >
      {initials(name)}
    </span>
  )
}
