import { SectionIntro } from './section-intro'

const FEATURES = [
  {
    title: 'Blocos',
    text: 'Títulos, listas, checklists, citações e código. Cada parágrafo é um bloco que se arrasta para outro lugar.',
  },
  {
    title: 'Árvore de páginas',
    text: 'Páginas dentro de páginas, em quantos níveis precisar. A árvore fica ao lado, sempre à vista.',
  },
  {
    title: 'Presença ao vivo',
    text: 'Quem está na página aparece numa cor, com o nome no cursor. O que cada um escreve chega aos outros na hora.',
  },
]

/** O que a página tem: blocos, árvore e presença. */
export function PagesSection() {
  return (
    <section
      id="paginas"
      aria-labelledby="paginas-title"
      className="border-line scroll-mt-16 border-t px-5 py-20 sm:px-8"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-10">
        <SectionIntro
          eyebrow="Páginas"
          id="paginas-title"
          title="Páginas em blocos, dentro de workspaces"
          lead="Cada workspace tem os próprios membros e a própria árvore de páginas."
        />
        <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-3">
          {FEATURES.map((feature) => (
            <li
              key={feature.title}
              className="border-line bg-surface flex flex-col gap-2 rounded-[10px] border p-6"
            >
              <h3 className="m-0 text-[18px] font-semibold tracking-[-0.01em]">
                {feature.title}
              </h3>
              <p className="text-fg2 m-0 text-[14.5px] leading-[1.6]">
                {feature.text}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
