# Collab Notes: front-end

Interface web do Collab Notes: landing, cadastro e login, workspaces com árvore de páginas, editor colaborativo em blocos, histórico de versões, lixeira, membros, links públicos, configurações e perfil.

Stack: Next.js 16 (App Router, com `cacheComponents`), React 19, Tailwind CSS 4, BlockNote 0.57 sobre Yjs, TanStack Query, React Hook Form com Zod, Orval para o cliente da API e Biome.

## Rodando depois de clonar

Precisa de Node.js 24 ou mais novo e da [API](../collab-notes-app-backend/README.md) rodando. Sem ela, só a landing abre.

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
| `npm run api:generate` | Regenera o cliente da API com o Orval |

O front ainda não tem testes automatizados nem CI. Antes de abrir um PR, rode `npm run lint` e `npm run build`.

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

Nada de `fetch` escrito à mão para a API. O Orval lê o Swagger do back-end e gera, em `src/api/generated/`, os hooks do TanStack Query, os tipos e os schemas Zod. Todas as chamadas passam por `src/api/http.ts`, que envia os cookies de sessão, renova o token antes de vencer e transforma erros em `ApiError`.

O código gerado é versionado, então o build não depende da API no ar. Quando o back-end mudar uma rota:

```bash
npm run api:generate          # lê http://localhost:3333/docs/json
```

Para ler o Swagger de outro endereço, use `ORVAL_INPUT=<url> npm run api:generate`.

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

Uma área não importa de outra. Se duas áreas precisam da mesma coisa, ela sobe para `src/`. A lógica fica em hooks, e os componentes só desenham. Formulários usam React Hook Form com schemas Zod.

## O que tem de não óbvio aqui

**Sessão.** Os tokens são cookies `httpOnly` gravados pela API, e o JavaScript nunca os vê. O front guarda no `localStorage` só a hora em que o acesso vence, para renovar antes e para saber se há sessão. Abas do mesmo navegador renovam em fila, porque reusar um refresh token derruba todas as sessões.

**Editor.** O BlockNote edita um `Y.Doc` sincronizado com o servidor por WebSocket. As edições também ficam no IndexedDB, então dá para continuar escrevendo sem conexão e sincronizar depois. O editor aceita só os blocos que o produto suporta: texto, títulos de 1 a 3, listas, checklist, citação e código (`src/components/editor/schema.ts`).

**Tempo real fora do editor.** Cada workspace aberto escuta um canal de eventos. Quando outra pessoa cria, move ou arquiva uma página, ou muda um membro, a tela atualiza sozinha e marca o que mudou.

**Tema.** Sistema, Claro ou Escuro, escolhido no Perfil. O tema vai para `<html data-theme>` por um script no `<head>` que roda antes da primeira pintura, para não piscar. As cores são variáveis CSS em `src/app/globals.css`. Use os tokens (`bg-surface`, `text-fg2`...), nunca cores fixas nem `@media (prefers-color-scheme)`.

**Controles.** Não há `<select>` nem campos de data nativos. O `Select` e o `DateTimePicker` de `src/components/ui/` usam a API `popover` do navegador, para abrir por cima de modais sem serem cortados. No celular, viram uma folha que sobe do rodapé.

## Design

O visual vem do handoff em [`design_handoff_collab_notes/`](design_handoff_collab_notes/README.md): tokens, tipografia (Schibsted Grotesk e Space Mono), telas de desktop e celular e estados. O [`brief-claude-design.md`](brief-claude-design.md) descreve o que cada tela faz. Quando o handoff não desenha algo (o calendário, por exemplo), siga os padrões dos componentes que já existem.

## Next.js 16

Esta versão do Next tem mudanças que quebram o que muita gente conhece das anteriores. Antes de mexer em rotas, cache ou layouts, consulte a documentação que vem com o pacote, em `node_modules/next/dist/docs/`. O [`AGENTS.md`](AGENTS.md) é recriado pelo próprio `next dev` com esse aviso.

## Para quem usa agentes de IA

As regras do projeto estão no [`CLAUDE.md`](CLAUDE.md). As skills dos agentes (`.agents/skills` e `.claude/skills`) não vão para o Git. Nenhuma é obrigatória para trabalhar no front. As que foram usadas, com origem e versão, estão no `skills-lock.json`.
