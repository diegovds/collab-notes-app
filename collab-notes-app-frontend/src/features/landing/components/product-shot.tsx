import { getImageProps } from 'next/image'

const ALT =
  'A página Planejamento Q1 aberta no Collab Notes, com a árvore de páginas à esquerda e Marina, Rafael e Júlia editando ao mesmo tempo'

// Capturas estáticas da tela T6 (o handoff pede imagem, não o editor ao vivo),
// feitas do protótipo em 2×, sem barras de rolagem: desktop em 1280 × 800 e
// celular em 390 × 844, cada um no tema claro e no escuro
const common = { alt: ALT, loading: 'eager', fetchPriority: 'high' } as const
const desktop = {
  width: 2560,
  height: 1600,
  sizes: '(min-width: 1184px) 1120px, 100vw',
}
const phone = { width: 780, height: 1688, sizes: '300px' }

const PHONE = '(max-width: 767px)'
const DARK = '(prefers-color-scheme: dark)'

/**
 * A imagem do produto no hero (handoff 7a–7c): a janela do app em 1120 × 700
 * com raio 14 no desktop; no celular, a tela de celular em 300 × 650 com
 * raio 30. Um <picture> só, que troca a captura pelo tema e pela largura.
 */
export function ProductShot() {
  const src = (file: string, size: typeof desktop | typeof phone) =>
    getImageProps({ ...common, ...size, src: `/landing/${file}.png` }).props

  const light = src('editor-light', desktop)
  const dark = src('editor-dark', desktop)
  const phoneLight = src('editor-phone', phone)
  const phoneDark = src('editor-phone-dark', phone)

  return (
    <div className="border-line aspect-[300/650] w-[300px] self-center overflow-hidden rounded-[30px] border shadow-[0_24px_60px_-16px_rgba(10,30,30,.3)] min-[1184px]:-mx-8 md:aspect-[1120/700] md:w-auto md:self-stretch md:rounded-[14px] md:shadow-[0_30px_80px_-20px_rgba(10,30,30,.28)]">
      {/* Bloco com a altura do quadro, para o object-cover preencher sem vão */}
      <picture className="block size-full">
        <source
          media={`${PHONE} and ${DARK}`}
          srcSet={phoneDark.srcSet}
          sizes={phone.sizes}
        />
        <source media={PHONE} srcSet={phoneLight.srcSet} sizes={phone.sizes} />
        <source media={DARK} srcSet={dark.srcSet} sizes={desktop.sizes} />
        <img
          {...light}
          alt={ALT}
          className="block size-full object-cover object-top-left"
        />
      </picture>
    </div>
  )
}
