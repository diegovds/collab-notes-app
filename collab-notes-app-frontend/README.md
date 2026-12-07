# Collab Notes: front-end

Interface web do Collab Notes: landing, cadastro e login, workspaces com árvore de páginas, editor colaborativo em blocos, histórico de versões, lixeira, membros, links públicos, configurações e perfil.

Stack: Next.js 16 (App Router, com `cacheComponents`), React 19, Tailwind CSS 4, BlockNote 0.57 sobre Yjs, TanStack Query, React Hook Form com Zod, Orval para o cliente da API e Biome.

## Rodando depois de clonar

Precisa de Node.js 24 ou mais novo e da [API](../collab-notes-app-backend/README.md) rodando. Sem ela, a landing e as telas de cadastro e login abrem, mas ninguém consegue entrar.

```bash
npm install
cp .env.example .env.local
npm run dev                   # http://localhost:3000
```

O `.env.local` tem uma variável só:

| Variável | Para quê | Padrão |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Endereço da API | `http://localhost:3333` |

Ela é embutida no código durante o `next build`. Para gerar um build apontando para outra API, ela precisa estar definida antes do build, não só na hora de rodar.

A API só aceita o endereço configurado no `WEB_URL` do back-end. Se você subir o front em outra porta, ajuste lá também.

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção (também confere os tipos) |
| `npm start` | Serve o build |
| `npm run lint` | Biome |
| `npm run format` | Biome corrigindo o que der |
| `npm run test` | Testes de unidade (Vitest) |
| `npm run test:watch` | Os mesmos testes, rodando de novo a cada mudança |
| `npm run api:generate` | Regenera o cliente da API com o Orval |

Antes de abrir um PR, rode `lint`, `test` e `build`. O CI ([`frontend.yml`](../.github/workflows/frontend.yml)) roda os três quando algo muda nesta pasta.

## Testes

```bash
npm test
```

São testes de unidade, com Vitest, para a lógica que não depende de tela: as regras de cada linha de Membros, o agrupamento da Lixeira, as posições ao mover páginas, a formatação de datas e tamanhos, as contas do calendário e os schemas dos formulários. Rodam no Node, sem navegador e sem a API, em menos de um segundo. Cada arquivo de teste fica ao lado do código que ele testa (`member-rules.test.ts` junto de `member-rules.ts`).

O fuso fica fixo em `America/Sao_Paulo` dentro dos testes (`vitest.config.mts`), para as datas darem o mesmo resultado em qualquer máquina e no CI, que roda em UTC.

No Windows, rode pelo PowerShell ou pelo CMD. No Git Bash, o Vitest falha antes de rodar qualquer teste, com "Cannot read properties of undefined (reading 'config')".

Os testes de ponta a ponta, que abrem o app num navegador com a API e o banco de verdade, ficam em [`e2e/`](../e2e/), na raiz do repositório (veja o [README da raiz](../README.md#testes-de-ponta-a-ponta)). Ainda não há testes de componentes.

## Telas

| Rota | Tela |
|---|---|
| `/` | Landing |
| `/sign-up`, `/sign-in` | Cadastro e login |
| `/welcome` | Primeiro workspace, para quem ainda não tem nenhum |
| `/workspaces/:id` | Início do workspace |
| `/workspaces/:id/pages/:pageId` | Página, com o editor |
| `/workspaces/:id/members` | Membros e papéis |
| `/workspaces/:id/trash` | Lixeira |
| `/workspaces/:id/settings` | Renomear ou excluir o workspace |
| `/profile`, `/profile/delete` | Perfil, senha, tema e exclusão da conta |
| `/share/:token` | Página aberta por link público, sem conta |

## Cliente da API (Orval)

As chamadas à API não são escritas à mão. O Orval lê o Swagger do back-end e gera, em `src/api/generated/`, os hooks do TanStack Query, os tipos e os schemas Zod. Tudo passa por `src/api/http.ts`, que envia os cookies de sessão, renova o token antes de vencer e transforma as respostas de erro em `ApiError`.

O código gerado é versionado, então o build não depende da API no ar. Quando o back-end mudar uma rota:

```bash
npm run api:generate          # lê http://localhost:3333/docs/json
```

Para ler o Swagger de outro endereço, use `ORVAL_INPUT=<url> npm run api:generate`.

## Cache de dados (TanStack Query)

Tudo o que vem da API fica no cache do TanStack Query, na memória da aba. São 11 chaves. Nove são as que o Orval gera, iguais ao caminho da rota; as outras duas foram escritas à mão.

Um dado vale 30 segundos antes de ser buscado de novo (`src/app/providers.tsx`), a não ser onde a tabela diz outra coisa. Erros 4xx não são repetidos. Um 5xx ou a falta de conexão, depois das retentativas, leva à tela "Algo deu errado".

### Conta e workspaces

| Chave | O que guarda | Quem atualiza |
|---|---|---|
| `['/users']` | A pessoa logada | Salvar o Perfil grava a resposta direto |
| `['/workspaces']` | Os workspaces e o papel da pessoa em cada um | Criar e renomear gravam direto. Os eventos ao vivo mudam nome e papel. É buscado de novo no login, ao mudar o próprio papel, ao sair de um workspace, ao ser removido de um e ao excluir um |
| `['/users/deletion-check']` | O que acontece com cada workspace se a conta for excluída | Validade zero: busca sempre. Também é buscado de novo depois de um conflito (409 ou 400) |

### Workspace aberto

| Chave | O que guarda | Quem atualiza |
|---|---|---|
| `['/workspaces/:id/pages']` | A árvore de páginas | Criar, renomear, trocar ícone, mover e arquivar mudam o cache na hora. Também os eventos ao vivo. Restaurar e reconectar o canal buscam de novo |
| `['/workspaces/:id/pages/archived']` | A lixeira | Eventos ao vivo. Arquivar, restaurar e reconectar buscam de novo |
| `['/workspaces/:id/members']` | Os membros | Adicionar grava direto, mudar papel é otimista, remover tira da lista. Também os eventos ao vivo e a reconexão |

### Página

| Chave | O que guarda | Quem atualiza |
|---|---|---|
| `['/pages/:id']` | Título, ícone, pai e se está na lixeira | Renomear, trocar ícone e mover são otimistas. Também os eventos ao vivo. O editor busca de novo quando reconecta com 4401, porque o papel ou a lixeira podem ter mudado |
| `['/pages/:id/share-links']` | Os links de compartilhamento | Validade zero, porque outra pessoa pode ter criado ou revogado um link. Criar põe o link no topo, revogar tira da lista |
| `['/pages/:id/snapshots', 'infinite']` | A lista do histórico, de 20 em 20 (`useInfiniteQuery`) | Só existe com o painel aberto. É buscada de novo quando uma versão some |
| `['/pages/:id/snapshots/:snapshotId']` | O estado de uma versão, para a prévia | Validade infinita: uma versão antiga não muda. É a única busca com `AbortSignal`, então trocar de versão rápido cancela o download anterior |

### Link público

| Chave | O que guarda | Quem atualiza |
|---|---|---|
| `['share', token]` | Título, ícone e papel do link | Validade infinita. A chave é escrita à mão porque a chamada é um `POST` (o ticket), que o Orval não gera como consulta |

### Como o cache se mantém em dia

O canal de eventos do workspace (`src/hooks/use-workspace-events.ts`) escreve direto em cinco chaves (árvore, lixeira, membros, página e lista de workspaces) com `setQueryData`. Quando outra pessoa move uma página, a árvore muda sem nenhuma requisição nova.

As mudanças otimistas (mover, renomear, trocar ícone, mudar papel, arquivar) cancelam a busca em andamento daquela chave, aplicam a mudança e desfazem se a API recusar. Listas usam `upsert` (`src/lib/upsert.ts`) e nunca `[...lista, item]`: o evento da própria ação pode chegar antes da resposta da API, e o item apareceria duas vezes.

Sair, trocar a senha, excluir a conta e perder a sessão chamam `queryClient.clear()`, para nada da pessoa anterior ficar na memória. Quando a página aberta deixa de existir para a pessoa, o "Voltar" do cartão também tira a lista de workspaces do cache antes de navegar.

## Como o código está organizado

```
src/
  app/          rotas do Next (grupos (guest) e (app), e /share)
  features/     uma pasta por área: auth, landing, workspaces, pages,
                members, trash, share, profile
  components/   peças usadas por mais de uma área (editor, modais, ui/)
  hooks/        hooks compartilhados (sessão, árvore, eventos ao vivo...)
  lib/          funções puras e utilitários (rotas, sessão, tema, colab)
  api/          http.ts e o código gerado pelo Orval
```

Uma área não importa de outra: se duas precisam da mesma coisa, ela sobe para `src/`. A lógica fica em hooks, e os componentes só desenham a tela. Os formulários usam React Hook Form com schemas Zod.

## Detalhes que não aparecem de cara

### Sessão e tempo real

Como o login e os WebSockets funcionam de ponta a ponta está no [README da raiz](../README.md#como-funcionam-o-login-e-o-tempo-real). No front, as peças são estas:

| Parte | Onde |
|---|---|
| Chamadas à API, renovação antes de vencer, fila entre abas, fim da sessão | `src/api/http.ts` |
| Hora em que o acesso vence e o motivo de uma sessão encerrada | `src/lib/session.ts` |
| Rotas que exigem (ou proíbem) sessão | `src/hooks/use-require-session.ts` e `use-guest-only.ts` |
| Canal de edição de quem tem conta (ticket, reconexão, IndexedDB, códigos de fechamento) | `src/features/pages/hooks/use-collab.ts` |
| Canal de edição de quem entra por link (sem IndexedDB) | `src/features/share/hooks/use-shared-collab.ts` |
| Canal de eventos e escrita no cache | `src/hooks/use-workspace-events.ts` |

### Editor

O BlockNote edita um `Y.Doc` sincronizado com o servidor por WebSocket. As edições também ficam no IndexedDB, então dá para continuar escrevendo sem conexão e sincronizar depois. O editor aceita só os blocos que o produto suporta: texto, títulos de 1 a 3, listas, checklist, citação e código (`src/components/editor/schema.ts`).

### Tema

A pessoa escolhe Sistema, Claro ou Escuro no Perfil. Um script no `<head>` grava o tema em `<html data-theme>` antes da primeira pintura, para a página não piscar no tema errado. As cores são variáveis CSS em `src/app/globals.css`: use os tokens (`bg-surface`, `text-fg2`...), nunca cores fixas nem `@media (prefers-color-scheme)`, que não enxerga a escolha.

### Seletores e datas

O app não usa `<select>` nem campos de data nativos. O `Select` e o `DateTimePicker` de `src/components/ui/` abrem com a API `popover` do navegador, que os coloca por cima de modais sem cortes. No celular, viram uma folha presa ao rodapé.

## Design

O visual vem do handoff em [`design_handoff_collab_notes/`](design_handoff_collab_notes/README.md): tokens, tipografia (Schibsted Grotesk e Space Mono), telas de desktop e celular e estados. O [`brief-claude-design.md`](brief-claude-design.md) descreve o que cada tela faz. Quando o handoff não desenha algo (o calendário, por exemplo), siga os padrões dos componentes que já existem.

## Next.js 16

O Next 16 mudou APIs de rotas, cache e layouts em relação às versões anteriores, e exemplos antigos da internet podem não funcionar mais. Antes de mexer nessas partes, consulte a documentação que vem com o pacote, em `node_modules/next/dist/docs/`. O [`AGENTS.md`](AGENTS.md) traz esse aviso e é recriado pelo próprio `next dev`.

## Para quem usa agentes de IA

As regras do projeto estão no [`CLAUDE.md`](CLAUDE.md). As skills dos agentes (`.agents/skills` e `.claude/skills`) não vão para o Git. Nenhuma é obrigatória para trabalhar no front. As que foram usadas, com origem e versão, estão no `skills-lock.json`.
