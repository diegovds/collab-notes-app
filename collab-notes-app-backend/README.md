# Collab Notes: back-end

API do Collab Notes: contas, workspaces, membros, páginas, histórico de versões e links de compartilhamento. Também mantém dois canais em WebSocket, um para a edição colaborativa (Yjs) e outro para os eventos ao vivo de cada workspace.

Stack: Fastify 5, TypeScript 7, Drizzle ORM 0.45, PostgreSQL 18, Yjs 13, Zod, Vitest com Testcontainers e Biome.

## Rodando depois de clonar

Precisa de Node.js 24 ou mais novo e de Docker.

```bash
npm install
cp .env.example .env          # depois troque o JWT_SECRET_KEY
docker compose up -d          # Postgres 18 em localhost:5432
npm run db:migrate            # cria as tabelas
npm run db:seed               # opcional: cenário de exemplo (apaga tudo antes)
npm run dev                   # http://localhost:3333
```

Com a API no ar, a documentação interativa fica em http://localhost:3333/docs. As rotas autenticadas aceitam o token no header `Authorization: Bearer ...`, o que facilita testar pelo Swagger.

## Variáveis de ambiente

O `.env` é validado na subida (`src/config/env.ts`). Se faltar algo, a API não sobe e diz o que falta.

| Variável | Para quê | Padrão |
|---|---|---|
| `DATABASE_URL` | Conexão com o Postgres | obrigatória |
| `JWT_SECRET_KEY` | Assina os tokens de acesso e os tickets de WebSocket. Mínimo de 32 caracteres | obrigatória |
| `BASE_URL` | Endereço público da própria API | obrigatória |
| `WEB_URL` | Endereço do front. É a única origem aceita pelo CORS | obrigatória |
| `PORT` | Porta HTTP | `3333` |
| `HOST` | Interface de rede | `0.0.0.0` |
| `NODE_ENV` | `development`, `test` ou `production` | `development` |

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor em modo watch, lendo o `.env` |
| `npm run build` | Compila para `dist/` |
| `npm start` | Aplica as migrations e sobe o servidor compilado |
| `npm run db:generate` | Gera uma migration a partir do schema |
| `npm run db:migrate` | Aplica as migrations pendentes no banco do `.env` |
| `npm run db:seed` | Apaga todos os dados e grava o cenário de desenvolvimento |
| `npm run db:backfill-text-length` | Conta os caracteres das versões gravadas antes da migration 0006 (rodar uma vez depois dela; rodar de novo não refaz nada) |
| `npm run db:studio` | Abre o Drizzle Studio para ver o banco |
| `npm run lint` | Biome (`lint:fix` corrige o que der) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Testes com Vitest e um Postgres descartável |

Antes de abrir um PR, rode `lint`, `typecheck` e `test`. O CI roda os três.

## Banco e migrations

O schema fica em `src/db/schema/`. Para mudar o banco:

1. Altere o schema.
2. Rode `npm run db:generate` e revise o SQL gerado em `migrations/`.
3. Rode `npm run db:migrate`.

O Drizzle aplica todas as migrations pendentes numa única transação, e um `CREATE INDEX` comum ali dentro bloqueia as escritas na tabela até o índice ficar pronto. Por isso, índice novo em tabela que já existe vai para `migrations/concurrent/`, como `CREATE INDEX CONCURRENTLY IF NOT EXISTS`. Com constraint nova é parecido: ela entra com `NOT VALID` na migration do Drizzle, e o `VALIDATE CONSTRAINT` vai para `concurrent/`. O `db:migrate` roda essa pasta depois das migrations normais, fora de transação. O passo a passo está no [`CLAUDE.md`](CLAUDE.md).

## Seed

`npm run db:seed` apaga todas as tabelas e grava um cenário fixo, pensado para cada tela do front ter um caso pronto para abrir. Rodar de novo sempre volta ao mesmo estado. Ele se recusa a rodar com `NODE_ENV=production`.

Todas as contas usam a senha `senha123`. A principal é `ana@example.com`, que tem os três papéis em workspaces diferentes. Os tokens dos links de compartilhamento do cenário só aparecem na saída do comando, porque o banco guarda apenas o hash deles.

O cenário fica em `src/db/seed/data.ts` e é montado com as mesmas funções dos repositórios que a API usa. Se você mudar o schema ou uma regra, atualize o cenário e o `seed.test.ts`.

## Testes

```bash
npm test
```

Cada execução sobe um Postgres 18 num container (Testcontainers), aplica as migrations e roda os testes contra ele. O Docker precisa estar aberto. O seu banco de desenvolvimento não é tocado.

No Windows, rode pelo PowerShell ou pelo CMD. No Git Bash, o Vitest pode falhar com "failed to find the runner".

Os testes ficam ao lado de cada módulo (`users.test.ts`, `pages.test.ts`...) e chamam a API com `app.inject()`, sem abrir porta.

## Como o código está organizado

```
src/
  app.ts            monta o Fastify (buildApp), sem singleton, para os testes
  server.ts         sobe o servidor
  config/env.ts     validação do .env
  db/               cliente, schema, seed e o executor de migrations concorrentes
  lib/              acesso por papel, hash de senha, tokens, cookies, erros
  middlewares/      authenticate
  modules/
    users           contas, login, sessão, perfil e exclusão de conta
    workspaces      workspaces
    members         membros e papéis
    pages           árvore de páginas, lixeira, mover
    snapshots       histórico de versões e restauração
    share-links     links públicos
    collab          edição em tempo real (Yjs via WebSocket)
    events          eventos ao vivo do workspace (WebSocket)
  routes/           registro das rotas
  scripts/          migrate e seed
migrations/         SQL gerado pelo Drizzle (+ concurrent/)
test/               setup global dos testes (container do Postgres)
```

Cada módulo comum tem cinco arquivos (`routes`, `controller`, `service`, `repository`, `schema`) e um de testes. O service confere o papel da pessoa no workspace. O repository não sabe nada de permissão.

## Regras de negócio

Tudo pertence a um workspace, não a uma pessoa. Os papéis são `owner`, `editor` e `viewer`, e quem não é membro recebe 404, não 403, para a API não revelar que o recurso existe.

Excluir uma página não a apaga: ela vai para a lixeira junto com as subpáginas, e dá para restaurar. As páginas só somem de verdade quando o workspace inteiro é excluído. Restaurar uma versão antiga cria uma página nova, "título (restaurada)", sem mexer na original.

Um workspace nunca fica sem owner. Quem exclui a conta precisa escolher um novo owner nos workspaces em que é o único owner e ainda há outros membros. Workspace em que a pessoa é a única integrante é excluído junto com a conta.

## Autenticação e tempo real

Como os dois funcionam de ponta a ponta (cookies, renovação, tickets, códigos de fechamento) está no [README da raiz](../README.md#como-funcionam-o-login-e-o-tempo-real). Aqui fica onde cada parte mora no código:

| Parte | Onde |
|---|---|
| Cookies de sessão (nomes, validade, `Secure` em produção) | `src/lib/auth-cookies.ts` |
| Login, renovação com rotação, logout, troca de senha | `src/modules/users/users.service.ts` |
| Conferência de cada requisição (assinatura, conta existe, token anterior à troca de senha) | `src/middlewares/authenticate.ts` |
| Ticket e conexão do canal de edição | `src/modules/collab/collab.routes.ts` e `collab.service.ts` |
| Documentos em memória, quem está conectado, desconectar alguém | `src/modules/collab/doc-manager.ts` e `shared-doc.ts` |
| Gravação das edições e compactação em snapshots | `src/modules/collab/collab.persistence.ts` |
| Canal de eventos (inscritos e publicação) | `src/modules/events/events.hub.ts` |

Toda mudança nova na árvore de páginas, nos membros ou no workspace precisa publicar o seu evento com `events.publish`, depois de gravada. Sem isso, as outras pessoas só veem a mudança quando recarregam a página.

## Deploy

O `Dockerfile` compila o projeto e, ao iniciar, aplica as migrations antes de subir o servidor. Publique num serviço que mantenha o processo rodando, como Railway, Render ou Fly.io. Serverless não serve: os WebSockets e os documentos em memória precisam de um processo que não seja desligado entre uma requisição e outra.

O `Dockerfile` já define `NODE_ENV=production`, que deixa os cookies `Secure` e os logs em JSON. Se publicar sem o Docker, defina essa variável você mesmo.

## Skill para agentes

Se você trabalha com agentes de IA (Claude Code e similares), o [`CLAUDE.md`](CLAUDE.md) exige a skill `supabase-postgres-best-practices` antes de qualquer mudança no banco. As pastas de skills ficam fora do Git, então um clone novo não traz a skill. Para instalar, nesta pasta:

```bash
npx skills add supabase/agent-skills
```

Escolha `supabase-postgres-best-practices` na lista. A origem e o commit usados estão em `skills-lock.json`.

## Documentos de referência

- [`instrucoes-backend.md`](instrucoes-backend.md): a especificação original (stack, estrutura, padrões de módulo, schema).
- [`CLAUDE.md`](CLAUDE.md): todas as decisões tomadas fora da especificação, com o motivo de cada uma.
