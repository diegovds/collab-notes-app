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

Os dois apps têm dependências separadas e rodam em terminais separados. A ordem importa: o front depende da API no ar.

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

Cuidado: o `npm run db:seed` apaga todos os dados do banco antes de gravar o cenário. Não rode num banco com dados que você queira manter.

## Portas

| Serviço | Endereço |
|---|---|
| Front-end | http://localhost:3000 |
| API | http://localhost:3333 |
| Swagger | http://localhost:3333/docs |
| Postgres | localhost:5432 (usuário e senha `docker`, banco `collab-notes`) |

A API só aceita requisições do endereço em `WEB_URL` (CORS). Se mudar a porta do front, mude também o `WEB_URL` no `.env` do back-end.

## Problemas comuns ao começar

- **O login funciona, mas a tela seguinte volta para o login.** A sessão fica em cookies `httpOnly` gravados pela API. Confira se o front acessa a API por `localhost` (e não `127.0.0.1`) e se o `WEB_URL` bate com o endereço do front.
- **A API não sobe e reclama do `JWT_SECRET_KEY`.** A chave precisa ter 32 caracteres ou mais.
- **`npm test` do back-end falha antes de rodar qualquer teste.** O Docker precisa estar aberto. No Windows, rode pelo PowerShell ou pelo CMD: no Git Bash, o Vitest pode falhar com "failed to find the runner".
- **Mudanças no front não aparecem.** Às vezes o `next dev` fica com cache velho. Pare e suba de novo.

## Lint e formatação

Os dois apps usam [Biome](https://biomejs.dev) no lugar de ESLint e Prettier. A configuração fica no [`biome.json`](biome.json) da raiz, e cada app herda dela. Mudou uma regra de estilo? Mude na raiz.

## CI

O workflow em [`.github/workflows/ci.yml`](.github/workflows/ci.yml) roda lint, typecheck e testes do back-end. Ele só dispara quando muda algo em `collab-notes-app-backend/`, no `biome.json` da raiz ou no próprio workflow. Um PR só de front não roda esse check. Se ele for marcado como obrigatório no GitHub, PRs só de front ficam travados esperando um check que nunca vai rodar.

O front ainda não tem CI. Antes de abrir um PR, rode `npm run lint` e `npm run build` na pasta dele.

## Para quem usa agentes de IA

Cada app tem um `CLAUDE.md` com as regras do projeto, e o front tem também um `AGENTS.md`. Os agentes leem esses arquivos sozinhos.

As skills dos agentes (`.agents/skills` e `.claude/skills`) não vão para o Git. O back-end exige uma delas, a `supabase-postgres-best-practices`, antes de qualquer mudança no banco. Como instalar está no [README do back-end](collab-notes-app-backend/README.md#skill-para-agentes). O `skills-lock.json` de cada app registra a origem e a versão das skills usadas.
