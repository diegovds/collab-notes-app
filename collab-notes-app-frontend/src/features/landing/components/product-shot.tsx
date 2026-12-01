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

// Lazy de propósito: há uma captura por tema e só a do tema em uso aparece.
// O navegador não baixa a escondida (display: none), e a visível, já na
// primeira tela, carrega na hora (com prioridade alta)
const props = (src: StaticImageData, sizes: string) =>
  getImageProps({
    src,
    sizes,
    alt: ALT,
    loading: 'lazy',
    fetchPriority: 'high',
  }).props

type ImageProps = ReturnType<typeof props>

/**
 * A imagem do produto no hero (handoff 7a–7c): a janela do app em 1120 × 700
 * com raio 14 no desktop; no celular, a tela de celular em 300 × 650 com
 * raio 30. Um <picture> por tema (o tema é a escolha do app, em data-theme,
 * que nenhuma media query enxerga), cada um trocando pela largura.
 */
export function ProductShot() {
  return (
    <div className="border-line aspect-[300/650] w-[300px] self-center overflow-hidden rounded-[30px] border shadow-[0_24px_60px_-16px_rgba(10,30,30,.3)] min-[1184px]:-mx-8 md:aspect-[1120/700] md:w-auto md:self-stretch md:rounded-[14px] md:shadow-[0_30px_80px_-20px_rgba(10,30,30,.28)]">
      <Shot
        desktop={props(editorLight, DESKTOP_SIZES)}
        phone={props(editorPhone, PHONE_SIZES)}
        className="block dark:hidden"
      />
      <Shot
        desktop={props(editorDark, DESKTOP_SIZES)}
        phone={props(editorPhoneDark, PHONE_SIZES)}
        className="hidden dark:block"
      />
    </div>
  )
}

/** Bloco com a altura do quadro, para o object-cover preencher sem vão */
function Shot({
  desktop,
  phone,
  className,
}: {
  desktop: ImageProps
  phone: ImageProps
  className: string
}) {
  return (
    <picture className={`size-full ${className}`}>
      <source media={PHONE} srcSet={phone.srcSet} sizes={PHONE_SIZES} />
      <img
        {...desktop}
        alt={ALT}
        className="block size-full object-cover object-top-left"
      />
    </picture>
  )
}
