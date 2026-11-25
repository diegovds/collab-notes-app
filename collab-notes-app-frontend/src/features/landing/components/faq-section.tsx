import { SectionIntro } from './section-intro'

const QUESTIONS = [
  {
    question: 'Como alguém entra no meu workspace?',
    answer:
      'O dono adiciona a pessoa pelo email da conta dela. Não há convite por link para workspaces.',
  },
  {
    question: 'Quem não tem conta consegue ler uma página?',
    answer:
      'Sim, com um link de página. Ele abre só aquela página, como leitor ou editor.',
  },
  {
    question: 'Dá para apagar uma página de vez?',
    answer:
      'Não. Uma página arquivada fica na lixeira e pode ser restaurada a qualquer momento.',
  },
  {
    question: 'Preciso salvar o que escrevo?',
    answer:
      'Não. Tudo é salvo enquanto você escreve, e o histórico guarda as versões.',
  },
]

/** Perguntas de quem vai levar a equipe, com as respostas abertas. */
export function FaqSection() {
  return (
    <section
      id="perguntas"
      aria-labelledby="perguntas-title"
      className="bg-side border-line scroll-mt-16 border-t px-5 py-20 sm:px-8"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <SectionIntro
          eyebrow="Perguntas"
          id="perguntas-title"
          title="Perguntas sobre o Collab Notes"
        />
        <dl className="m-0">
          {QUESTIONS.map((item) => (
            <div
              key={item.question}
              className="border-line flex flex-col gap-1.5 border-b py-5 first:pt-0"
            >
              <dt className="text-[16px] font-semibold">{item.question}</dt>
              <dd className="text-fg2 m-0 text-[14.5px] leading-[1.6]">
                {item.answer}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
