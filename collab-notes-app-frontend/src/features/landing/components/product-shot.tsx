import { getImageProps, type StaticImageData } from 'next/image'
import editorDark from '../assets/editor-dark.png'
import editorLight from '../assets/editor-light.png'
import editorPhone from '../assets/editor-phone.png'
import editorPhoneDark from '../assets/editor-phone-dark.png'

const ALT =
  'A página Planejamento Q1 aberta no Collab Notes, com a árvore de páginas à esquerda e Marina, Rafael e Júlia editando ao mesmo tempo'

// Capturas estáticas da tela T6 (o handoff pede imagem, não o editor ao vivo),
// feitas do protótipo em 2×, sem barras de rolagem: desktop em 1280 × 800 e
// celular em 390 × 844, cada um no tema claro e no escuro. Importadas (não em
// public/): o endereço leva um hash do conteúdo, então trocar a captura troca
// o endereço e nenhum cache mostra a antiga
const DESKTOP_SIZES = '(min-width: 1184px) 1120px, 100vw'
const PHONE_SIZES = '300px'

const PHONE = '(max-width: 767px)'
const DARK = '(prefers-color-scheme: dark)'

const props = (src: StaticImageData, sizes: string) =>
  getImageProps({
    src,
    sizes,
    alt: ALT,
    loading: 'eager',
    fetchPriority: 'high',
  }).props

/**
 * A imagem do produto no hero (handoff 7a–7c): a janela do app em 1120 × 700
 * com raio 14 no desktop; no celular, a tela de celular em 300 × 650 com
 * raio 30. Um <picture> só, que troca a captura pelo tema e pela largura.
 */
export function ProductShot() {
  const light = props(editorLight, DESKTOP_SIZES)
  const dark = props(editorDark, DESKTOP_SIZES)
  const phoneLight = props(editorPhone, PHONE_SIZES)
  const phoneDark = props(editorPhoneDark, PHONE_SIZES)

  return (
    <div className="border-line aspect-[300/650] w-[300px] self-center overflow-hidden rounded-[30px] border shadow-[0_24px_60px_-16px_rgba(10,30,30,.3)] min-[1184px]:-mx-8 md:aspect-[1120/700] md:w-auto md:self-stretch md:rounded-[14px] md:shadow-[0_30px_80px_-20px_rgba(10,30,30,.28)]">
      {/* Bloco com a altura do quadro, para o object-cover preencher sem vão */}
      <picture className="block size-full">
        <source
          media={`${PHONE} and ${DARK}`}
          srcSet={phoneDark.srcSet}
          sizes={PHONE_SIZES}
        />
        <source media={PHONE} srcSet={phoneLight.srcSet} sizes={PHONE_SIZES} />
        <source media={DARK} srcSet={dark.srcSet} sizes={DESKTOP_SIZES} />
        <img
          {...light}
          alt={ALT}
          className="block size-full object-cover object-top-left"
        />
      </picture>
    </div>
  )
}
