import { SectionIntro } from './section-intro'
import { VersionsPreview } from './versions-preview'

// Retenção do histórico (brief, T10)
const RETENTION = [
  { span: 'Últimas 24 h', rule: 'todas as versões' },
  { span: 'Até 7 dias', rule: 'uma por hora' },
  { span: 'Até 30 dias', rule: 'uma por dia' },
  { span: 'Depois disso', rule: 'uma por semana' },
]

/** Versões automáticas e lixeira: o que não se perde. */
export function VersionsSection() {
  return (
    <section
      id="versoes"
      aria-labelledby="versoes-title"
      className="border-line scroll-mt-16 border-t px-5 py-20 sm:px-8"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <div className="flex flex-col gap-6">
          <SectionIntro
            eyebrow="Versões"
            id="versoes-title"
            title="Versões que se guardam sozinhas"
            lead="Não existe botão de salvar. Restaurar uma versão volta a página como estava."
          />
          <dl className="border-line m-0 border-t text-[14.5px]">
            {RETENTION.map((item) => (
              <div
                key={item.span}
                className="border-line flex justify-between gap-6 border-b py-3"
              >
                <dt className="font-semibold">{item.span}</dt>
                <dd className="text-fg2 m-0">{item.rule}</dd>
              </div>
            ))}
          </dl>
          <p className="text-fg2 m-0 text-[14.5px] leading-[1.6]">
            Uma página arquivada vai para a lixeira: sai da árvore e volta
            inteira quando alguém a restaura.
          </p>
        </div>
        <VersionsPreview />
      </div>
    </section>
  )
}
