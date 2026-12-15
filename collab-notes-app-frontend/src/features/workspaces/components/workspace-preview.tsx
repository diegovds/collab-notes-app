import { Monogram } from '@/components/monogram'
import { PresenceAvatar, presenceHue } from '@/components/presence'
import { type Role, RoleLabel } from '@/components/role-label'

type WorkspacePreviewProps = {
  /** O nome que está sendo digitado (vazio: o texto de exemplo) */
  name: string
  user?: { id: string; name: string; email: string }
}

// Constante: com o texto direto no JSX, o Biome lê "role" como papel ARIA
const OWNER: Role = 'owner'

const AREAS = ['Início', 'Membros', 'Lixeira', 'Configurações']

/**
 * Painel da boas-vindas (T3): a barra lateral do workspace que a pessoa está
 * criando, com o nome acompanhando o campo e ela como owner. Mesmas medidas
 * da barra do app (T4), sem ações. Decorativo: o AuthShell o esconde dos
 * leitores de tela.
 */
export function WorkspacePreview({ name, user }: WorkspacePreviewProps) {
  const typed = name.trim()

  return (
    <div className="border-line bg-side flex w-70 flex-col overflow-hidden rounded-2xl border shadow-[0_16px_40px_rgba(0,0,0,.08)]">
      <div className="flex items-center gap-2.5 px-4.5 pt-5 pb-3">
        {/* Sem nome ainda: a caixa contornada, não um quadrado cheio e vazio */}
        <Monogram name={typed || ' '} selected={Boolean(typed)} large />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span
            className={`truncate text-sm font-semibold ${typed ? '' : 'text-fg3'}`}
          >
            {typed || 'Nome do workspace'}
          </span>
          <RoleLabel role={OWNER} />
        </span>
      </div>
      <ul className="text-fg2 m-0 flex list-none flex-col gap-px px-2.5 pb-2.5 text-sm/[normal]">
        {AREAS.map((area, index) => (
          <li
            key={area}
            className={`rounded-md px-2.5 py-1.5 ${index === 0 ? 'bg-active text-fg' : ''}`}
          >
            {area}
          </li>
        ))}
      </ul>
      <div className="border-line h-44 border-t px-4.5 pt-2.5">
        <span className="text-fg3 text-[12.5px]">Páginas</span>
      </div>
      {user && (
        <div className="border-line flex items-center gap-2.5 border-t px-4.5 py-3">
          <PresenceAvatar name={user.name} hue={presenceHue(user.id)} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-[13px] font-medium">
              {user.name}
            </span>
            <span className="text-fg3 truncate text-xs">{user.email}</span>
          </span>
        </div>
      )}
    </div>
  )
}
