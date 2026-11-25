import { getImageProps } from 'next/image'

const ALT =
  'A página Planejamento Q1 aberta no Collab Notes, com a árvore de páginas à esquerda e Marina, Rafael e Júlia editando ao mesmo tempo'

// Capturas estáticas da tela T6 (o handoff pede imagem, não o editor ao vivo):
// desktop claro e escuro em 1280 × 800, e o celular em 390 × 844 (2×)
const common = { alt: ALT, loading: 'eager', fetchPriority: 'high' } as const
const desktop = {
  width: 1281,
  height: 801,
  sizes: '(min-width: 1184px) 1120px, 100vw',
}

/**
 * A imagem do produto no hero (handoff 7a–7c): a janela do app em 1120 × 700
 * com raio 14 no desktop; no celular, a tela de celular em 300 × 650 com
 * raio 30. Um <picture> só, que troca a captura pelo tema e pela largura.
 */
export function ProductShot() {
  const light = getImageProps({
    ...common,
    ...desktop,
    src: '/landing/editor-light.png',
  })
  const dark = getImageProps({
    ...common,
    ...desktop,
    src: '/landing/editor-dark.png',
  })
  const phone = getImageProps({
    ...common,
    width: 782,
    height: 1690,
    sizes: '300px',
    src: '/landing/editor-phone.png',
  })

  return (
    <div className="border-line aspect-[300/650] w-[300px] self-center overflow-hidden rounded-[30px] border shadow-[0_24px_60px_-16px_rgba(10,30,30,.3)] min-[1184px]:-mx-8 md:aspect-[1120/700] md:w-auto md:self-stretch md:rounded-[14px] md:shadow-[0_30px_80px_-20px_rgba(10,30,30,.28)]">
      <picture>
        <source
          media="(max-width: 767px)"
          srcSet={phone.props.srcSet}
          sizes="300px"
        />
        <source
          media="(prefers-color-scheme: dark)"
          srcSet={dark.props.srcSet}
          sizes={desktop.sizes}
        />
        <img
          {...light.props}
          alt={ALT}
          className="size-full object-cover object-top-left"
        />
      </picture>
    </div>
  )
}
