# Collab Notes

Editor de documentos em blocos com edição em tempo real, no estilo de um Notion simplificado. As pessoas se organizam em workspaces, escrevem páginas aninhadas umas nas outras e editam juntas, vendo o cursor e o nome de quem está na mesma página. Cada página guarda o histórico de versões e pode ser compartilhada por link, com quem não tem conta.

O repositório tem duas aplicações:

| Pasta | O que é | Stack |
|---|---|---|
| [`collab-notes-app-backend`](collab-notes-app-backend/README.md) | API REST e WebSockets | Fastify 5, TypeScript 7, Drizzle, PostgreSQL 18, Yjs |
| [`collab-notes-app-frontend`](collab-notes-app-frontend/README.md) | Interface web | Next.js 16, React 19, Tailwind 4, BlockNote, TanStack Query |

Os detalhes de cada uma estão no README da pasta. Este aqui cobre o que vale para as duas e o caminho para ter tudo rodando depois de clonar.

## O que você precisa ter instalado

- Node.js 24 ou mais novo. O CI e o Dockerfile usam o 26.
- npm (vem com o Node).
- Docker, para o Postgres local e para os testes do back-end, que sobem um banco descartável com Testcontainers.
- Git.

## Depois de clonar

Cada app tem as próprias dependências e roda no próprio terminal. Suba o back-end primeiro: sem a API, o front só mostra a landing.

### 1. Back-end

```bash
cd collab-notes-app-backend
npm install
cp .env.example .env
```

Abra o `.env` e troque o `JWT_SECRET_KEY` por uma chave sua, com pelo menos 32 caracteres. O resto já aponta para o Postgres do `docker-compose.yml` e para as portas padrão.

```bash
docker compose up -d     # Postgres 18 na porta 5432
npm run db:migrate       # cria as tabelas
npm run db:seed          # opcional: grava contas e workspaces de exemplo
npm run dev              # API em http://localhost:3333
```

A documentação da API (Swagger) fica em http://localhost:3333/docs.

### 2. Front-end

Em outro terminal:

```bash
cd collab-notes-app-frontend
npm install
cp .env.example .env.local
npm run dev              # app em http://localhost:3000
```

O `.env.local` só tem o `NEXT_PUBLIC_API_URL`, que já aponta para `http://localhost:3333`.

### 3. Entrar

Se você rodou o seed, entre com `ana@example.com` e a senha `senha123`. A Ana é a conta mais completa do cenário: é owner, editora e leitora em workspaces diferentes, então dá para ver todas as telas. As outras contas (`bruno@`, `marina@`, `rafael@`, `julia@`, `paula@` e `carlos@example.com`) usam a mesma senha.

Sem o seed, crie uma conta pela tela de cadastro.

O `npm run db:seed` apaga todos os dados do banco antes de gravar o cenário. Não rode num banco com dados que você queira manter.

## Portas

| Serviço | Endereço |
|---|---|
| Front-end | http://localhost:3000 |
| API | http://localhost:3333 |
| Swagger | http://localhost:3333/docs |
| Postgres | localhost:5432 (usuário e senha `docker`, banco `collab-notes`) |

A API só aceita requisições do endereço em `WEB_URL` (CORS). Se mudar a porta do front, mude também o `WEB_URL` no `.env` do back-end.

## Problemas comuns ao começar

Se o login passa, mas a tela seguinte volta para o login, o problema costuma ser o cookie de sessão. A API grava a sessão em cookies `httpOnly`, e eles só chegam se o front abrir a API por `localhost` (não por `127.0.0.1`) e se o `WEB_URL` do back-end for o endereço do front.

A API se recusa a subir com um `JWT_SECRET_KEY` de menos de 32 caracteres.

Os testes do back-end precisam do Docker aberto. No Windows, rode pelo PowerShell ou pelo CMD: no Git Bash, o Vitest pode falhar com "failed to find the runner" antes de rodar qualquer teste.

Às vezes o `next dev` fica com cache velho e não mostra o que você mudou. Pare e suba de novo.

## Lint e formatação

Os dois apps usam [Biome](https://biomejs.dev) no lugar de ESLint e Prettier. A configuração fica no [`biome.json`](biome.json) da raiz, e cada app herda dela. Mudou uma regra de estilo? Mude na raiz.

## CI

Cada app tem o seu workflow, e cada um só dispara quando muda algo na pasta dele, no `biome.json` da raiz ou no próprio workflow:

| Workflow | Roda |
|---|---|
| [`ci.yml`](.github/workflows/ci.yml) (nome "CI") | lint, typecheck e testes do back-end |
| [`frontend.yml`](.github/workflows/frontend.yml) (nome "Front-end") | lint, testes e build do front (o build confere os tipos) |

Por causa desse filtro, um PR só de front não roda o check do back-end, e vice-versa. Se você marcar os checks como obrigatórios no GitHub, um PR que não mexe numa das pastas fica travado esperando um check que nunca vai rodar.

## Para quem usa agentes de IA

Cada app tem um `CLAUDE.md` com as regras do projeto, e o front tem também um `AGENTS.md`. Os agentes leem esses arquivos sozinhos.

As skills dos agentes (`.agents/skills` e `.claude/skills`) não vão para o Git. O back-end exige uma delas, a `supabase-postgres-best-practices`, antes de qualquer mudança no banco. Como instalar está no [README do back-end](collab-notes-app-backend/README.md#skill-para-agentes). O `skills-lock.json` de cada app registra a origem e a versão das skills usadas.
