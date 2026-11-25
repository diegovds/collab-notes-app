import { MockWindow } from './mock-window'

const VERSIONS = [
  { when: 'Hoje, 10:42', kind: 'Versão atual', size: '4,2 KB', current: true },
  { when: 'Hoje, 10:31', kind: 'Automática', size: '4,1 KB' },
  { when: 'Hoje, 09:58', kind: 'Automática', size: '3,8 KB' },
  { when: 'Ontem, 18:00', kind: 'Uma por hora', size: '2,9 KB' },
  { when: 'Ontem, 17:00', kind: 'Uma por hora', size: '2,7 KB' },
  { when: '22 nov, 12:00', kind: 'Uma por dia', size: '1,9 KB' },
]

/** O histórico de versões de uma página, da mais recente para a mais antiga. */
export function VersionsPreview() {
  return (
    <MockWindow
      label="O histórico de versões da página Plano de lançamento, com versões de hoje, de ontem e de dias atrás"
      bar={
        <span className="min-w-0 truncate">
          <b className="text-fg font-medium">Histórico de versões</b> · Plano de
          lançamento
        </span>
      }
    >
      <ul className="m-0 list-none p-0">
        {VERSIONS.map((version) => (
          <li
            key={version.when}
            className={`border-line flex items-center justify-between gap-4 border-b px-5 py-3 last:border-b-0 ${
              version.current ? 'bg-accent-soft' : ''
            }`}
          >
            <span className="flex flex-col">
              <b
                className={`text-[14px] font-medium ${version.current ? 'text-accent' : ''}`}
              >
                {version.when}
              </b>
              <span className="text-fg3 font-mono text-[10.5px] tracking-[0.05em] uppercase">
                {version.kind}
              </span>
            </span>
            <span className="text-fg2 text-[13px] tabular-nums">
              {version.size}
            </span>
          </li>
        ))}
      </ul>
    </MockWindow>
  )
}
