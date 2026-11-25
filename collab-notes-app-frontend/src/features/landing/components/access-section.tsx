import { SectionIntro } from './section-intro'

// Permissões do brief (tabela "Permissões")
const ROLES = ['Leitor', 'Editor', 'Dono'] as const
type Role = (typeof ROLES)[number]

const PERMISSIONS: { action: string; roles: Role[] }[] = [
  {
    action: 'Ver páginas, membros e histórico',
    roles: ['Leitor', 'Editor', 'Dono'],
  },
  { action: 'Ver a lixeira', roles: ['Leitor', 'Editor', 'Dono'] },
  {
    action: 'Escrever, criar, mover e arquivar páginas',
    roles: ['Editor', 'Dono'],
  },
  {
    action: 'Restaurar da lixeira e restaurar versões',
    roles: ['Editor', 'Dono'],
  },
  { action: 'Criar e revogar links de página', roles: ['Editor', 'Dono'] },
  { action: 'Adicionar membros e mudar papéis', roles: ['Dono'] },
  { action: 'Renomear e excluir o workspace', roles: ['Dono'] },
]

const HEAD_CELL =
  'text-fg3 px-3 py-3 font-mono text-[10.5px] font-normal tracking-[0.05em] uppercase'

/** Papéis do workspace e links de página para quem não é membro. */
export function AccessSection() {
  return (
    <section
      id="acesso"
      aria-labelledby="acesso-title"
      className="bg-side border-line scroll-mt-16 border-t px-5 py-20 sm:px-8"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <div className="flex flex-col gap-6">
          <SectionIntro
            eyebrow="Acesso"
            id="acesso-title"
            title="Três papéis no workspace"
            lead="Cada membro é leitor, editor ou dono, e o app mostra a cada um só o que o papel dele permite fazer."
          />
          <div className="border-line bg-surface flex flex-col gap-2 rounded-[10px] border p-5">
            <h3 className="m-0 text-[15px] font-semibold">Links de página</h3>
            <p className="text-fg2 m-0 text-[14px] leading-[1.6]">
              Para quem não é membro: o link abre uma página só, como leitor ou
              editor, com validade se você quiser. Revogado, para de funcionar
              na hora.
            </p>
          </div>
        </div>
        <div className="border-line bg-surface min-w-0 overflow-hidden rounded-[10px] border">
          <table className="w-full border-collapse text-[14px]">
            <caption className="sr-only">O que cada papel pode fazer</caption>
            <thead>
              <tr className="border-line border-b">
                <th
                  scope="col"
                  className={`${HEAD_CELL} pl-4 text-left sm:pl-5`}
                >
                  Ação
                </th>
                {ROLES.map((role) => (
                  <th
                    key={role}
                    scope="col"
                    className={`${HEAD_CELL} w-14 text-center sm:w-20`}
                  >
                    {role}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.map((permission) => (
                <tr
                  key={permission.action}
                  className="border-line border-b last:border-b-0"
                >
                  <th
                    scope="row"
                    className="py-3 pr-2 pl-4 text-left font-normal sm:px-5"
                  >
                    {permission.action}
                  </th>
                  {ROLES.map((role) => (
                    <td key={role} className="px-1 py-3 text-center sm:px-3">
                      {permission.roles.includes(role) ? (
                        <span className="text-accent font-semibold">
                          <span aria-hidden="true">✓</span>
                          <span className="sr-only">Sim</span>
                        </span>
                      ) : (
                        <span className="text-fg3">
                          <span aria-hidden="true">–</span>
                          <span className="sr-only">Não</span>
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
