import {
  type Block,
  bullet,
  code,
  h2,
  h3,
  numbered,
  p,
  quote,
  todo,
} from './blocks.js'

/**
 * O cenário do seed. Pensado para que cada tela e cada regra do back-end
 * tenham um caso pronto para abrir, sempre com os mesmos nomes:
 *
 * - **Ana** (a pessoa principal) vê os três papéis: owner (Produto Atlas,
 *   Estúdio Ribeiro, Diário pessoal), editor (Pesquisa UX, Novo projeto) e
 *   leitora (Clientes Sul).
 * - **Excluir a conta da Ana** (`GET /users/deletion-check`) cai nos três
 *   casos: Produto Atlas tem outro owner (ela só sai), Diário pessoal só tem
 *   ela (é excluído junto) e Estúdio Ribeiro tem outros membros e só ela de
 *   owner (precisa escolher quem vira owner).
 * - **Membros:** Produto Atlas tem 6 (2 owners, 2 editores, 2 leitores);
 *   Estúdio Ribeiro tem um owner só (o "último owner"). Carlos tem conta e
 *   nenhum workspace: serve para "Adicionar" e para a boas-vindas (T3).
 * - **Árvore** com três níveis, ícones e páginas sem ícone; **lixeira** com
 *   subpáginas arquivadas junto com o pai e uma página cujo pai também está
 *   na lixeira (restaurar a manda para a raiz).
 * - **Histórico:** Planejamento Q1 tem 30 versões (mais de uma página de 20),
 *   espalhadas pelas faixas da retenção; Onboarding não tem nenhuma.
 * - **Links:** de leitor sem validade, de editor com validade, expirado e de
 *   página na lixeira (inválido).
 * - **Vazios:** Novo projeto não tem páginas (Ana editora, Júlia leitora).
 */

export const PASSWORD = 'senha123'

export const USERS = {
  ana: { name: 'Ana Ribeiro', email: 'ana@example.com', daysAgo: 120 },
  bruno: { name: 'Bruno Alves', email: 'bruno@example.com', daysAgo: 118 },
  marina: { name: 'Marina Couto', email: 'marina@example.com', daysAgo: 100 },
  rafael: { name: 'Rafael Lima', email: 'rafael@example.com', daysAgo: 90 },
  julia: { name: 'Júlia Prado', email: 'julia@example.com', daysAgo: 75 },
  paula: { name: 'Paula Nunes', email: 'paula@example.com', daysAgo: 40 },
  carlos: { name: 'Carlos Souza', email: 'carlos@example.com', daysAgo: 3 },
} as const

export type UserKey = keyof typeof USERS
export type Role = 'owner' | 'editor' | 'viewer'

/** Tempo relativo a "agora", para o seed parecer recente em qualquer dia. */
export type Age = { days?: number; hours?: number; minutes?: number }

export type ShareSpec = {
  role: 'editor' | 'viewer'
  createdBy: UserKey
  /** Validade a partir de agora: positiva (vale até lá) ou negativa (expirado) */
  expiresInHours?: number
  label: string
}

export type PageSpec = {
  title: string
  icon?: string
  createdBy: UserKey
  /** Sem blocos: página sem conteúdo e sem nenhuma versão */
  blocks?: Block[]
  children?: PageSpec[]
  /** Arquivada há tanto tempo; as subpáginas vão junto, salvo se tiverem a sua */
  archived?: Age
  /** Muitas versões, espalhadas pelas faixas da retenção (ver HISTORY_AGES) */
  longHistory?: boolean
  shareLinks?: ShareSpec[]
}

export type WorkspaceSpec = {
  name: string
  createdBy: UserKey
  daysAgo: number
  members: [UserKey, Role, number][]
  pages: PageSpec[]
}

/**
 * Idade de cada versão do histórico longo, uma por "faixa" da retenção
 * escalonada (snapshots.repository.ts): tudo das últimas 24 h, uma por hora
 * até 7 dias, uma por dia até 30 e uma por semana depois. Assim a limpeza
 * de hora em hora não apaga nada do seed. A mais nova é "agora" (a base que
 * o collab carrega). 30 versões: duas páginas da lista de 20.
 */
export const HISTORY_AGES: Age[] = [
  { minutes: 0 },
  { minutes: 5 },
  { minutes: 40 },
  { hours: 2 },
  { hours: 5 },
  { hours: 9 },
  { hours: 15 },
  { hours: 22 },
  { days: 1, hours: 3 },
  { days: 1, hours: 14 },
  { days: 2, hours: 6 },
  { days: 3 },
  { days: 4, hours: 2 },
  { days: 5, hours: 10 },
  { days: 6, hours: 18 },
  ...[8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28].map((days) => ({ days })),
  ...[33, 40, 47, 54].map((days) => ({ days })),
]

const Q1_BLOCKS: Block[] = [
  p(
    'Objetivo do trimestre: reduzir o tempo de onboarding de novos workspaces de 9 para 4 minutos, sem perder a taxa de ativação da primeira semana.',
  ),
  h2('Entregas'),
  todo('Novo fluxo de boas-vindas', true),
  todo('Mover páginas pela árvore, com "Mover para…" no toque', true),
  todo('Histórico de versões com prévia'),
  todo('Links de compartilhamento com validade'),
  h2('Riscos'),
  quote(
    'Se o histórico depender de salvar manualmente, ninguém vai usar. Entrevista com clientes, março.',
  ),
  bullet(
    'Mover para dentro de uma subpágina precisa aparecer como destino inválido.',
  ),
  bullet('Links de editor não podem mudar o título da página.'),
  code('PATCH /pages/:id/move\n{ "parentId": "…", "position": 2 }'),
]

/**
 * A versão `index` (0 = a mais antiga) de uma página com histórico longo:
 * o conteúdo cresce com o tempo e as tarefas vão sendo marcadas, para a
 * prévia de cada versão mostrar algo diferente.
 */
export function historyBlocks(blocks: Block[], index: number, total: number) {
  const visible = Math.max(1, Math.ceil((blocks.length * (index + 1)) / total))
  const late = index >= total - 4
  return blocks
    .slice(0, visible)
    .map((block) =>
      block.type === 'checkListItem' && !late
        ? { ...block, checked: false }
        : block,
    )
}

export const WORKSPACES: WorkspaceSpec[] = [
  {
    name: 'Produto Atlas',
    createdBy: 'ana',
    daysAgo: 115,
    members: [
      ['ana', 'owner', 115],
      ['bruno', 'owner', 110],
      ['marina', 'editor', 95],
      ['rafael', 'editor', 85],
      ['julia', 'viewer', 70],
      ['paula', 'viewer', 35],
    ],
    pages: [
      {
        title: 'Visão geral',
        icon: '📌',
        createdBy: 'ana',
        blocks: [
          p(
            'O Atlas reúne o planejamento do produto, as pesquisas com clientes e as atas do time.',
          ),
          h2('Como usar este workspace'),
          numbered('Comece pelo Roadmap 2027 para ver o que vem por aí.'),
          numbered('As pesquisas ficam em Pesquisas, uma página por estudo.'),
          numbered('Toda reunião ganha uma ata em Atas de reunião.'),
          h3('Combinados'),
          bullet('Decisões importantes ficam escritas, não só no chat.'),
          bullet('Quem cria a página é quem cuida dela.'),
        ],
        shareLinks: [
          { role: 'editor', createdBy: 'ana', label: 'editor, sem validade' },
        ],
      },
      {
        title: 'Roadmap 2027',
        icon: '🗺️',
        createdBy: 'bruno',
        blocks: [
          p('Prioridades do ano, revisadas no começo de cada trimestre.'),
          h2('Temas'),
          bullet('Um workspace novo precisa ser útil já no primeiro dia.'),
          bullet(
            'Ninguém pode perder texto: histórico automático e lixeira para desfazer enganos.',
          ),
        ],
        children: [
          {
            title: 'Planejamento Q1',
            icon: '📅',
            createdBy: 'ana',
            blocks: Q1_BLOCKS,
            longHistory: true,
            shareLinks: [
              {
                role: 'viewer',
                createdBy: 'ana',
                label: 'leitor, sem validade',
              },
              {
                role: 'editor',
                createdBy: 'bruno',
                expiresInHours: 72,
                label: 'editor, expira em 3 dias',
              },
              {
                role: 'viewer',
                createdBy: 'ana',
                expiresInHours: -48,
                label: 'leitor, expirado (inválido)',
              },
            ],
            children: [
              {
                title: 'Riscos',
                icon: '⚠️',
                createdBy: 'marina',
                blocks: [
                  h2('Riscos do trimestre'),
                  todo('Validar o novo onboarding com 5 clientes', true),
                  todo('Medir a ativação antes e depois'),
                  quote('Mudança grande de fluxo sem medir antes é aposta.'),
                ],
              },
              {
                title: 'Métricas do trimestre',
                icon: '📊',
                createdBy: 'rafael',
                blocks: [
                  p('Tempo até o primeiro documento: 9 min → meta de 4 min.'),
                  p('Ativação na primeira semana: 62% → manter acima de 60%.'),
                ],
              },
            ],
          },
          {
            title: 'Planejamento Q2',
            createdBy: 'bruno',
            blocks: [p('Rascunho: a definir depois da revisão do Q1.')],
          },
        ],
      },
      {
        title: 'Pesquisas',
        icon: '🧪',
        createdBy: 'marina',
        blocks: [
          p(
            'Uma página por estudo: o que queríamos descobrir e o que aprendemos.',
          ),
        ],
        children: [
          {
            title: 'Entrevistas com clientes',
            icon: '🎙️',
            createdBy: 'marina',
            blocks: [
              h2('O que ouvimos'),
              quote(
                '"Eu só confio no editor se der para voltar atrás." Cliente B2B, março.',
              ),
              bullet('7 de 10 pessoas já perderam texto em outra ferramenta.'),
              bullet('Ninguém salva versão manualmente.'),
            ],
          },
          {
            title: 'Pesquisa de satisfação',
            icon: '📋',
            createdBy: 'julia',
            blocks: [p('NPS do trimestre: 41 (meta: 45).')],
          },
        ],
      },
      {
        title: 'Atas de reunião',
        icon: '📝',
        createdBy: 'rafael',
        blocks: [p('Atas em ordem: a mais recente fica por último.')],
        children: [
          {
            title: 'Reunião de planejamento',
            createdBy: 'rafael',
            blocks: [
              h2('Decisões'),
              numbered('Histórico de versões entra no Q1.'),
              numbered(
                'Links de compartilhamento ficam para o fim do trimestre.',
              ),
              h2('Próximos passos'),
              todo('Bruno: revisar o escopo do Q2'),
              todo('Marina: marcar as entrevistas', true),
            ],
          },
          {
            title: 'Retrospectiva',
            createdBy: 'bruno',
            blocks: [
              h3('Foi bem'),
              bullet('O novo fluxo de boas-vindas saiu na data combinada.'),
              h3('Melhorar'),
              bullet('Escrever as decisões no mesmo dia.'),
            ],
          },
        ],
      },
      // Sem conteúdo e sem versões: estados vazios do editor e do histórico
      { title: 'Onboarding', createdBy: 'ana' },
      // Lixeira: arquivada há 2 dias, com as subpáginas junto
      {
        title: 'Rascunhos antigos',
        icon: '🗃️',
        createdBy: 'ana',
        archived: { days: 2 },
        blocks: [p('Ideias que não foram para a frente.')],
        shareLinks: [
          {
            role: 'viewer',
            createdBy: 'ana',
            label: 'leitor, página na lixeira (inválido)',
          },
        ],
        children: [
          {
            title: 'Ideia descartada',
            createdBy: 'ana',
            blocks: [p('Modo apresentação.')],
          },
          {
            title: 'Brainstorm de nomes',
            icon: '💡',
            createdBy: 'bruno',
            blocks: [bullet('Atlas'), bullet('Mapa'), bullet('Bússola')],
          },
        ],
      },
      // Lixeira: o pai está na lixeira; a filha foi arquivada antes dele,
      // então aparece separada e, restaurada, volta para a raiz
      {
        title: 'Roadmap 2026',
        icon: '🧭',
        createdBy: 'bruno',
        archived: { days: 10 },
        blocks: [p('Substituído pelo Roadmap 2027.')],
        children: [
          {
            title: 'Planejamento Q4 2026',
            createdBy: 'bruno',
            archived: { days: 12 },
            blocks: [p('Encerrado.')],
          },
        ],
      },
    ],
  },
  {
    name: 'Estúdio Ribeiro',
    createdBy: 'ana',
    daysAgo: 80,
    members: [
      ['ana', 'owner', 80],
      ['marina', 'editor', 60],
      ['rafael', 'viewer', 50],
    ],
    pages: [
      {
        title: 'Clientes',
        icon: '🤝',
        createdBy: 'ana',
        blocks: [
          bullet('Padaria Central: identidade visual'),
          bullet('Café do Porto: cardápio'),
        ],
        children: [
          {
            title: 'Padaria Central',
            icon: '🥐',
            createdBy: 'marina',
            blocks: [
              todo('Enviar a proposta', true),
              todo('Primeira apresentação'),
            ],
          },
        ],
      },
      {
        title: 'Orçamentos',
        icon: '💰',
        createdBy: 'ana',
        blocks: [p('Tabela de preços revisada em outubro.')],
      },
    ],
  },
  {
    name: 'Diário pessoal',
    createdBy: 'ana',
    daysAgo: 60,
    members: [['ana', 'owner', 60]],
    pages: [
      {
        title: 'Leituras',
        icon: '📚',
        createdBy: 'ana',
        blocks: [
          todo('Terminar o livro do mês'),
          todo('Anotar as citações', true),
        ],
      },
    ],
  },
  {
    name: 'Pesquisa UX',
    createdBy: 'marina',
    daysAgo: 70,
    members: [
      ['marina', 'owner', 70],
      ['ana', 'editor', 65],
      ['julia', 'viewer', 55],
    ],
    pages: [
      {
        title: 'Testes de usabilidade',
        icon: '🔍',
        createdBy: 'marina',
        blocks: [
          h2('Roteiro'),
          numbered('Criar um workspace'),
          numbered('Convidar uma pessoa'),
          numbered('Restaurar uma versão'),
        ],
      },
      {
        title: 'Personas',
        icon: '👥',
        createdBy: 'ana',
        blocks: [
          p(
            'A gestora organiza o workspace; o redator escreve quase todo dia. Quem só lê de vez em quando ainda não tem persona.',
          ),
        ],
      },
    ],
  },
  {
    name: 'Clientes Sul',
    createdBy: 'rafael',
    daysAgo: 50,
    members: [
      ['rafael', 'owner', 50],
      ['ana', 'viewer', 45],
      ['bruno', 'editor', 45],
    ],
    pages: [
      {
        title: 'Contas ativas',
        icon: '🏢',
        createdBy: 'rafael',
        blocks: [
          bullet('Porto Alegre: 12 contas'),
          bullet('Curitiba: 8 contas'),
        ],
      },
      {
        title: 'Metas do semestre',
        icon: '🎯',
        createdBy: 'bruno',
        blocks: [p('Chegar a 30 contas ativas no Sul.')],
      },
    ],
  },
  // Sem páginas: estados vazios do Início para editora (Ana) e leitora (Júlia)
  {
    name: 'Novo projeto',
    createdBy: 'bruno',
    daysAgo: 1,
    members: [
      ['bruno', 'owner', 1],
      ['ana', 'editor', 1],
      ['julia', 'viewer', 1],
    ],
    pages: [],
  },
]
