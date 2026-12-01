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

Página nenhuma é apagada de verdade. "Excluir" manda a página para a lixeira junto com as subpáginas, e dá para restaurar. Já restaurar uma versão antiga cria uma página nova, "título (restaurada)", sem mexer na original.

Um workspace nunca fica sem owner. Quem exclui a conta precisa escolher um novo owner em cada workspace onde é o único.

## Autenticação

O login grava dois cookies `httpOnly`. O `cn_access` é um JWT de 15 minutos. O `cn_refresh` é um token opaco de 30 dias, e o banco guarda só o hash dele. O corpo da resposta traz só a validade do acesso, para o front renovar antes de vencer.

Cada refresh troca o par de tokens. Reusar um refresh token já usado derruba todas as sessões da pessoa. Trocar a senha também derruba todas, na hora, inclusive os WebSockets abertos.

Como a sessão vive em cookies, front e API precisam estar no mesmo site em produção (por exemplo `app.com` e `api.app.com`). Em domínios diferentes, os cookies viram de terceiros e o navegador bloqueia.

## Tempo real

O documento de cada página é um `Y.Doc` mantido em memória pelo servidor. O front pede um ticket de 60 segundos (`POST /collab/ticket`) e abre o WebSocket com ele. Edições de leitores são descartadas no servidor. O estado é gravado no Postgres e compactado em snapshots, que viram o histórico de versões.

O canal de eventos (`/workspaces/:id/events`) avisa os outros membros quando alguém cria, move, arquiva ou restaura páginas, ou mexe nos membros e no workspace.

Os documentos ficam na memória de um processo só, então a API roda numa instância única. Escalar para várias instâncias exigiria um backend compartilhado para o Yjs.

## Deploy

O `Dockerfile` compila o projeto e, ao iniciar, aplica as migrations antes de subir o servidor. Publique num serviço que mantenha o processo rodando, como Railway, Render ou Fly.io. Serverless não serve: os WebSockets e os documentos em memória precisam de um processo que não seja desligado entre uma requisição e outra.

Em produção, defina `NODE_ENV=production`: os cookies passam a ser `Secure` e os logs saem em JSON.

## Skill para agentes

Se você trabalha com agentes de IA (Claude Code e similares), o [`CLAUDE.md`](CLAUDE.md) exige a skill `supabase-postgres-best-practices` antes de qualquer mudança no banco. As pastas de skills ficam fora do Git, então um clone novo não traz a skill. Para instalar, nesta pasta:

```bash
npx skills add supabase/agent-skills
```

Escolha `supabase-postgres-best-practices` na lista. A origem e o commit usados estão em `skills-lock.json`.

## Documentos de referência

- [`instrucoes-backend.md`](instrucoes-backend.md): a especificação original (stack, estrutura, padrões de módulo, schema).
- [`CLAUDE.md`](CLAUDE.md): todas as decisões tomadas fora da especificação, com o motivo de cada uma.
