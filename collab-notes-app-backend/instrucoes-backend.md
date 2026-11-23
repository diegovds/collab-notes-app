# Instruções para Gerar o Backend — Editor Colaborativo em Blocos

Este documento descreve a stack, a arquitetura e os padrões do backend do editor colaborativo (estilo Notion simplificado). Ele é uma adaptação do padrão usado no `car-dealership-backend`, com sincronização em tempo real via Yjs + WebSocket, workspaces com papéis, testes e deploy em servidor contínuo.

Use-o como referência para gerar módulos novos: basta informar as tabelas desejadas.

> Versões verificadas no registro do npm em 23/11/2026.

---

## O que mudou em relação ao padrão original

| Antes | Agora | Motivo |
|---|---|---|
| Deploy serverless na Vercel | Servidor contínuo (Railway, Render, Fly.io) com Dockerfile | Função serverless não mantém conexões WebSocket abertas |
| `fastify-bcrypt` | `bcryptjs` direto (`src/lib/hash.ts`) | O plugin não é atualizado desde 2022 e depende de `fastify-plugin` v2 |
| `@rocketseat/eslint-config` | Biome | O config da Rocketseat ainda exige ESLint 8 e não suporta TypeScript 7 |
| `bitnami/postgresql` | `postgres:18` (imagem oficial) | A Bitnami encerrou o catálogo gratuito em 2025 |
| Recurso pertence a `userId` | Recurso pertence a um **workspace**, com papéis | Vários usuários editam os mesmos documentos |
| `AppError` duplicado em cada service | `src/lib/app-error.ts` + `setErrorHandler` | Uma definição só e respostas de erro padronizadas |
| `app` singleton | Função `buildApp()` | Testes criam instâncias isoladas |
| CommonJS, imports sem extensão | ESM (`"type": "module"`), imports com `.js` | Exigido por `module: nodenext` para o `tsc` compilar |
| Sem testes | Vitest + Testcontainers + GitHub Actions | |

---

## Stack

| Tecnologia | Versão | Papel |
|---|---|---|
| **Node.js** | 26 LTS (mínimo 24) | Runtime |
| **TypeScript** | ^7.0.2 | Linguagem (compilador nativo, ~10x mais rápido) |
| **Fastify** | ^5.12.8 | Framework HTTP (use ≥ 5.12.2 por correções de segurança) |
| **@fastify/websocket** | ^11.3.7 | WebSocket (baseado em `ws` 8) |
| **Yjs** | ^13.6.33 | CRDT do documento |
| **y-protocols** | ^1.0.7 | Protocolo de sync e awareness (presença) |
| **lib0** | ^0.2.117 | Encoder/decoder binário usado pelo Yjs |
| **Drizzle ORM** | ^0.45.4 | ORM / query builder |
| **Drizzle Kit** | ^0.31.11 | Migrations |
| **pg** | ^8.23.1 | Driver PostgreSQL |
| **PostgreSQL** | 18 | Banco de dados |
| **Zod** | ^4.6.7 | Validação e schemas (Swagger) |
| **fastify-type-provider-zod** | ^7.0.0 | Integração Zod/Fastify/Swagger |
| **openapi-types** | ^12.1.3 | Peer dependency do type provider |
| **@fastify/jwt** | ^10.2.6 | Autenticação JWT |
| **bcryptjs** | ^3.0.3 | Hash de senhas (já traz tipos) |
| **@fastify/swagger** + **@fastify/swagger-ui** | ^9.9.5 / ^6.1.4 | Documentação OpenAPI |
| **@fastify/cors** | ^11.4.3 | CORS |
| **tsx** | ^4.23.15 | Dev server com watch |
| **Biome** | ^2.6.8 | Lint + formatação |
| **Vitest** | ^5.1.1 | Testes |
| **@testcontainers/postgresql** | ^12.2.1 | Postgres real nos testes |

**Notas sobre versões**
- **TypeScript 7** não tem API programática. Ferramentas que dependem dela (como o `typescript-eslint`, cujo peer aceita só `<6.1.0`) não funcionam com ele. Por isso o lint é feito com o Biome, que não depende do TypeScript. O `tsx` usa esbuild e também não é afetado.
- **Drizzle 1.0** está em release candidate. Fique na linha 0.45 até sair a versão estável.
- **Yjs 14** está em beta. Fique na 13.x, que é a usada pelo BlockNote e pelo `y-websocket`.
- **PostgreSQL 19** saiu em 19/11/2026. Use o 18 até o seu provedor de deploy oferecer o 19; trocar depois é só mudar a tag da imagem.

---

## Estrutura de Pastas

```
migrations/                        # Geradas pelo drizzle-kit (na raiz, para o build e o Docker)
src/
├── @types/
│   └── fastify-jwt.d.ts           # Tipagem dos payloads JWT
├── config/
│   └── env.ts                     # Validação de variáveis de ambiente com Zod
├── db/
│   ├── client.ts                  # Pool do pg + instância do Drizzle
│   └── schema/
│       ├── index.ts               # Re-exporta todos os schemas
│       ├── custom-types.ts        # Tipo bytea (updates binários do Yjs)
│       ├── users.ts
│       ├── workspaces.ts          # workspaces + workspace_members
│       ├── pages.ts
│       ├── page-content.ts        # page_updates + page_snapshots
│       ├── share-links.ts
│       └── relations.ts           # Todas as relações (evita import circular)
├── lib/
│   ├── access.ts                  # Checagem de papel no workspace/página
│   ├── app-error.ts               # Classe de erro de negócio
│   ├── hash.ts                    # bcrypt
│   └── token.ts                   # Tokens aleatórios + hash (links de compartilhamento)
├── middlewares/
│   └── authenticate.ts            # Valida o JWT de acesso
├── modules/
│   ├── users/                     # Padrão fixo (5 arquivos)
│   ├── workspaces/                # Padrão CRUD
│   ├── members/                   # Padrão CRUD
│   ├── pages/                     # Padrão CRUD (exemplo completo abaixo)
│   ├── snapshots/                 # Histórico de versões
│   ├── share-links/               # Links públicos
│   └── collab/                    # Tempo real (estrutura própria)
│       ├── collab.schema.ts
│       ├── collab.service.ts      # Emissão e validação de tickets
│       ├── collab.routes.ts       # POST /collab/ticket + WebSocket
│       ├── shared-doc.ts          # Um Y.Doc por página + conexões
│       ├── doc-manager.ts         # Carrega/descarrega documentos da memória
│       └── collab.persistence.ts  # Log de updates, snapshots, compactação
├── routes/
│   └── index.ts                   # Rota default + registro dos módulos
├── scripts/
│   └── migrate.ts                 # Aplica migrations (start em produção)
├── app.ts                         # buildApp(): instância + plugins
└── server.ts                      # Inicialização + desligamento gracioso
test/
└── global-setup.ts                # Sobe o Postgres com Testcontainers
```

---

## Docker

### `docker-compose.yml` (desenvolvimento)

As credenciais devem bater com o `DATABASE_URL` do `.env`.

```yml
services:
  postgres:
    image: postgres:18
    ports:
      - '5432:5432'
    environment:
      POSTGRES_USER: docker
      POSTGRES_PASSWORD: docker
      POSTGRES_DB: collab-notes
    volumes:
      - pgdata:/var/lib/postgresql

volumes:
  pgdata:
```

> A partir do Postgres 18, a imagem oficial monta o volume em `/var/lib/postgresql`, não mais em `/var/lib/postgresql/data`. Montar no caminho antigo faz o container falhar ao subir.

### `Dockerfile` (produção)

```dockerfile
FROM node:26-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:26-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY migrations ./migrations
EXPOSE 3333
CMD ["sh", "-c", "node dist/scripts/migrate.js && node dist/server.js"]
```

### Comandos

```bash
docker compose up -d        # Subir o banco
docker compose ps           # Verificar se está rodando
docker compose down         # Parar
docker compose down -v      # Parar e apagar os dados
```

> Depois de subir o container, rode `npm run db:migrate` para criar as tabelas.

---

## `package.json`

```json
{
  "name": "collab-notes-backend",
  "type": "module",
  "engines": {
    "node": ">=24"
  },
  "scripts": {
    "dev": "tsx watch --env-file=.env src/server.ts",
    "build": "tsc -p tsconfig.build.json",
    "start": "node dist/scripts/migrate.js && node dist/server.js",
    "typecheck": "tsc --noEmit",
    "lint": "biome check .",
    "lint:fix": "biome check --write .",
    "db:generate": "drizzle-kit generate",
    "db:migrate": "tsx --env-file=.env src/scripts/migrate.ts",
    "db:studio": "drizzle-kit studio",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "@fastify/cors": "^11.4.3",
    "@fastify/jwt": "^10.2.6",
    "@fastify/swagger": "^9.9.5",
    "@fastify/swagger-ui": "^6.1.4",
    "@fastify/websocket": "^11.3.7",
    "bcryptjs": "^3.0.3",
    "drizzle-orm": "^0.45.4",
    "fastify": "^5.12.8",
    "fastify-type-provider-zod": "^7.0.0",
    "lib0": "^0.2.117",
    "openapi-types": "^12.1.3",
    "pg": "^8.23.1",
    "y-protocols": "^1.0.7",
    "yjs": "^13.6.33",
    "zod": "^4.6.7"
  },
  "devDependencies": {
    "@biomejs/biome": "^2.6.8",
    "@testcontainers/postgresql": "^12.2.1",
    "@types/node": "^26.6.6",
    "@types/pg": "^8.23.1",
    "@types/ws": "^8.18.2",
    "drizzle-kit": "^0.31.11",
    "tsx": "^4.23.15",
    "typescript": "^7.0.2",
    "vitest": "^5.1.1"
  }
}
```

- `npm run dev`: servidor em modo watch, carregando o `.env`
- `npm run db:generate`: gera a migration a partir do schema
- `npm run db:migrate`: aplica as migrations no banco local
- `npm start`: aplica as migrations e sobe o servidor compilado (usado em produção)

---

## `tsconfig.json` e `tsconfig.build.json`

```json
{
  "$schema": "https://www.schemastore.org/tsconfig",
  "compilerOptions": {
    "target": "es2024",
    "lib": ["es2024"],
    "module": "nodenext",
    "moduleResolution": "nodenext",
    "types": ["node"],
    "strict": true,
    "skipLibCheck": true,
    "rootDir": "./src",
    "outDir": "./dist",
    "sourceMap": true
  },
  "include": ["src"]
}
```

```json
{
  "extends": "./tsconfig.json",
  "exclude": ["src/**/*.test.ts"]
}
```

- `moduleResolution` precisa ser `nodenext` quando `module` é `nodenext`. O original usava `node16`, o que o `tsc` rejeita (só funcionava porque o `tsx` não faz checagem de tipos).
- No TypeScript 7, `types` vem vazio por padrão e `rootDir` passa a ser a pasta do `tsconfig`, por isso os dois estão explícitos.
- `esModuleInterop` foi removido: no TS 7 ele não pode mais ser `false`, então declará-lo é redundante.

---

## Biome (`biome.json`)

Substitui ESLint + Prettier. Configurado no estilo da Rocketseat (aspas simples, sem ponto e vírgula, vírgula final).

```json
{
  "$schema": "https://biomejs.dev/schemas/2.6.8/schema.json",
  "vcs": { "enabled": true, "clientKind": "git", "useIgnoreFile": true },
  "formatter": {
    "enabled": true,
    "indentStyle": "space",
    "indentWidth": 2,
    "lineWidth": 80
  },
  "javascript": {
    "formatter": {
      "quoteStyle": "single",
      "semicolons": "asNeeded",
      "trailingCommas": "all"
    }
  },
  "linter": {
    "enabled": true,
    "rules": { "recommended": true }
  },
  "assist": {
    "enabled": true,
    "actions": { "source": { "organizeImports": "on" } }
  }
}
```

---

## Arquivos Base

### `.gitignore`

```
node_modules
dist
.env
```

### `.env`

Credenciais devem bater com o `docker-compose.yml`.

```env
PORT=3333
DATABASE_URL="postgresql://docker:docker@localhost:5432/collab-notes"
JWT_SECRET_KEY="troque-por-uma-chave-com-pelo-menos-32-caracteres"
BASE_URL="http://localhost:3333"
WEB_URL="http://localhost:3000"
```

### `src/config/env.ts`

```ts
import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().default(3333),
  DATABASE_URL: z.string(),
  JWT_SECRET_KEY: z.string().min(32),
  BASE_URL: z.url(),
  WEB_URL: z.url(), // origem do front, usada no CORS
})

export const env = envSchema.parse(process.env)
```

### `drizzle.config.ts`

```ts
import { defineConfig } from 'drizzle-kit'

// Carrega o .env sem depender do dotenv (API nativa do Node)
try {
  process.loadEnvFile()
} catch {}

export default defineConfig({
  out: './migrations',
  schema: './src/db/schema/index.ts',
  dialect: 'postgresql',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
})
```

### `src/db/client.ts`

```ts
import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import { env } from '../config/env.js'
import * as schema from './schema/index.js'

export const pool = new Pool({ connectionString: env.DATABASE_URL })

export const db = drizzle({ client: pool, schema })
```

### `src/scripts/migrate.ts`

```ts
import path from 'node:path'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool } from 'pg'

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

try {
  console.log('Rodando migrations...')
  await migrate(drizzle(pool), {
    migrationsFolder: path.resolve('migrations'),
  })
  console.log('Migrations aplicadas com sucesso!')
} catch (error) {
  console.error('Erro ao rodar migrations:', error)
  process.exitCode = 1
} finally {
  await pool.end()
}
```

### `src/@types/fastify-jwt.d.ts`

Há dois tipos de token: o de **acesso** (REST) e o **ticket** de conexão WebSocket. O campo `typ` impede que um ticket seja usado como token de acesso, e vice-versa.

```ts
import '@fastify/jwt'

type AccessTokenPayload = {
  sub: string
  typ: 'access'
}

type CollabTicketPayload = {
  sub: string // id do usuário, ou "share:<id do link>"
  typ: 'collab'
  pageId: string
  role: 'owner' | 'editor' | 'viewer'
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AccessTokenPayload | CollabTicketPayload
    user: AccessTokenPayload
  }
}
```

### `src/lib/app-error.ts`

```ts
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message)
    this.name = 'AppError'
  }
}
```

### `src/lib/hash.ts`

```ts
import { compare, hash } from 'bcryptjs'

const SALT_ROUNDS = 10

export function hashPassword(plain: string) {
  return hash(plain, SALT_ROUNDS)
}

export function verifyPassword(plain: string, hashed: string) {
  return compare(plain, hashed)
}
```

### `src/lib/token.ts`

Tokens de compartilhamento são guardados só como hash, como as sessões do My Blockly Maze.

```ts
import { createHash, randomBytes } from 'node:crypto'

export function generateToken() {
  return randomBytes(32).toString('base64url')
}

export function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}
```

### `src/middlewares/authenticate.ts`

```ts
import type { FastifyReply, FastifyRequest } from 'fastify'

export async function authenticate(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  try {
    await request.jwtVerify()
  } catch {
    return reply.status(401).send({ message: 'Token inválido ou ausente' })
  }

  // Um ticket de WebSocket não pode ser usado como token de acesso
  if (request.user.typ !== 'access') {
    return reply.status(401).send({ message: 'Token inválido ou ausente' })
  }
}
```

### `src/app.ts`

```ts
import fastifyCors from '@fastify/cors'
import fastifyJwt from '@fastify/jwt'
import fastifySwagger from '@fastify/swagger'
import fastifySwaggerUi from '@fastify/swagger-ui'
import fastifyWebsocket from '@fastify/websocket'
import fastify from 'fastify'
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod'
import { env } from './config/env.js'
import { AppError } from './lib/app-error.js'
import { routes } from './routes/index.js'

export function buildApp() {
  const app = fastify({
    logger: env.NODE_ENV !== 'test',
  }).withTypeProvider<ZodTypeProvider>()

  app.setSerializerCompiler(serializerCompiler)
  app.setValidatorCompiler(validatorCompiler)

  app.register(fastifyCors, {
    origin: env.WEB_URL,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })

  app.register(fastifyJwt, { secret: env.JWT_SECRET_KEY })

  // Limita o tamanho de cada mensagem WebSocket (1 MB)
  app.register(fastifyWebsocket, {
    options: { maxPayload: 1024 * 1024 },
  })

  app.register(fastifySwagger, {
    openapi: {
      info: {
        title: 'Collab Notes API',
        version: '0.0.1',
        description: 'API do editor colaborativo em blocos',
      },
      components: {
        securitySchemes: {
          bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        },
      },
      security: [{ bearerAuth: [] }],
    },
    transform: jsonSchemaTransform,
  })

  app.register(fastifySwaggerUi, { routePrefix: '/docs' })

  app.setErrorHandler((error, request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      return reply
        .status(400)
        .send({ message: 'Dados inválidos', issues: error.validation })
    }

    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({ message: error.message })
    }

    if (error.statusCode && error.statusCode < 500) {
      return reply.status(error.statusCode).send({ message: error.message })
    }

    request.log.error(error)
    return reply.status(500).send({ message: 'Erro interno do servidor' })
  })

  app.register(routes)

  return app
}
```

### `src/server.ts`

```ts
import { buildApp } from './app.js'
import { env } from './config/env.js'

const app = buildApp()

await app.listen({ host: env.HOST, port: env.PORT })

// Ao desligar, o onClose do módulo collab salva os documentos abertos
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    await app.close()
    process.exit(0)
  })
}
```

> `host: '0.0.0.0'` é obrigatório em container. Com o padrão (`localhost`), o servidor não recebe conexões de fora.

### `src/routes/index.ts`

```ts
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { env } from '../config/env.js'
import { collabRoutes } from '../modules/collab/collab.routes.js'
import { pagesRoutes } from '../modules/pages/pages.routes.js'
import { usersRoutes } from '../modules/users/users.routes.js'
// import { workspacesRoutes } from '../modules/workspaces/workspaces.routes.js'
// import { membersRoutes } from '../modules/members/members.routes.js'
// import { snapshotsRoutes } from '../modules/snapshots/snapshots.routes.js'
// import { shareLinksRoutes } from '../modules/share-links/share-links.routes.js'

export async function routes(app: FastifyInstance) {
  app.get(
    '/',
    {
      schema: {
        tags: ['Default'],
        security: [],
        summary: 'Página inicial da API',
        response: { 200: z.object({ api: z.string() }) },
      },
    },
    async (_request, reply) => {
      reply.send({ api: `Acesse ${env.BASE_URL}/docs para ver a documentação.` })
    },
  )

  app.register(usersRoutes)
  app.register(pagesRoutes)
  app.register(collabRoutes)
  // app.register(workspacesRoutes)
  // app.register(membersRoutes)
  // app.register(snapshotsRoutes)
  // app.register(shareLinksRoutes)
}
```

---

## Schema do Banco

A regra principal: **o conteúdo da página vive no Yjs (binário); todo o resto vive em tabelas normais.** Título e árvore de páginas ficam no Postgres porque a sidebar e a busca precisam deles sem abrir o documento.

### `src/db/schema/custom-types.ts`

```ts
import { customType } from 'drizzle-orm/pg-core'

// Updates do Yjs são Uint8Array. O driver pg só envia como binário
// quando recebe um Buffer, então a conversão é feita aqui.
export const bytea = customType<{ data: Uint8Array; driverData: Buffer }>({
  dataType() {
    return 'bytea'
  },
  toDriver(value) {
    return Buffer.from(value.buffer, value.byteOffset, value.byteLength)
  },
  fromDriver(value) {
    return value // Buffer já é um Uint8Array
  },
})
```

### `src/db/schema/users.ts`

```ts
import { pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core'

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 120 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  password: varchar('password', { length: 255 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
})
```

### `src/db/schema/workspaces.ts`

```ts
import {
  pgEnum,
  pgTable,
  primaryKey,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'
import { users } from './users.js'

export const workspaceRole = pgEnum('workspace_role', [
  'owner',
  'editor',
  'viewer',
])

export const workspaces = pgTable('workspaces', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 120 }).notNull(),
  ownerId: uuid('owner_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
})

export const workspaceMembers = pgTable(
  'workspace_members',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: workspaceRole('role').notNull().default('viewer'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.userId] })],
)
```

### `src/db/schema/pages.ts`

```ts
import {
  type AnyPgColumn,
  doublePrecision,
  index,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'
import { users } from './users.js'
import { workspaces } from './workspaces.js'

export const pages = pgTable(
  'pages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    parentId: uuid('parent_id').references((): AnyPgColumn => pages.id, {
      onDelete: 'cascade',
    }),
    title: varchar('title', { length: 255 }).notNull().default('Sem título'),
    icon: varchar('icon', { length: 32 }),
    // double permite inserir entre duas páginas sem renumerar as outras
    position: doublePrecision('position').notNull().default(0),
    plainText: text('plain_text').notNull().default(''), // para busca
    createdBy: uuid('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index('pages_workspace_parent_idx').on(t.workspaceId, t.parentId)],
)
```

### `src/db/schema/page-content.ts`

```ts
import { bigint, index, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core'
import { bytea } from './custom-types.js'
import { pages } from './pages.js'

// Log de updates do Yjs ainda não compactados
export const pageUpdates = pgTable(
  'page_updates',
  {
    id: bigint('id', { mode: 'number' })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    pageId: uuid('page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    update: bytea('update').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index('page_updates_page_idx').on(t.pageId, t.id)],
)

// Estado completo compactado. Também serve de histórico de versões.
export const pageSnapshots = pgTable(
  'page_snapshots',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    pageId: uuid('page_id')
      .notNull()
      .references(() => pages.id, { onDelete: 'cascade' }),
    state: bytea('state').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index('page_snapshots_page_idx').on(t.pageId, t.createdAt)],
)
```

### `src/db/schema/share-links.ts`

```ts
import { pgEnum, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core'
import { pages } from './pages.js'
import { users } from './users.js'

export const shareRole = pgEnum('share_role', ['editor', 'viewer'])

export const shareLinks = pgTable('share_links', {
  id: uuid('id').defaultRandom().primaryKey(),
  pageId: uuid('page_id')
    .notNull()
    .references(() => pages.id, { onDelete: 'cascade' }),
  tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
  role: shareRole('role').notNull().default('viewer'),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  createdBy: uuid('created_by').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
})
```

### `src/db/schema/relations.ts`

Todas as relações num arquivo só, para os schemas não importarem uns aos outros em círculo.

```ts
import { relations } from 'drizzle-orm'
import { pageSnapshots, pageUpdates } from './page-content.js'
import { pages } from './pages.js'
import { shareLinks } from './share-links.js'
import { users } from './users.js'
import { workspaceMembers, workspaces } from './workspaces.js'

export const usersRelations = relations(users, ({ many }) => ({
  memberships: many(workspaceMembers),
}))

export const workspacesRelations = relations(workspaces, ({ one, many }) => ({
  owner: one(users, { fields: [workspaces.ownerId], references: [users.id] }),
  members: many(workspaceMembers),
  pages: many(pages),
}))

export const workspaceMembersRelations = relations(
  workspaceMembers,
  ({ one }) => ({
    workspace: one(workspaces, {
      fields: [workspaceMembers.workspaceId],
      references: [workspaces.id],
    }),
    user: one(users, {
      fields: [workspaceMembers.userId],
      references: [users.id],
    }),
  }),
)

export const pagesRelations = relations(pages, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [pages.workspaceId],
    references: [workspaces.id],
  }),
  parent: one(pages, {
    fields: [pages.parentId],
    references: [pages.id],
    relationName: 'page_tree',
  }),
  children: many(pages, { relationName: 'page_tree' }),
  updates: many(pageUpdates),
  snapshots: many(pageSnapshots),
  shareLinks: many(shareLinks),
}))
```

### `src/db/schema/index.ts`

```ts
export * from './page-content.js'
export * from './pages.js'
export * from './relations.js'
export * from './share-links.js'
export * from './users.js'
export * from './workspaces.js'
```

---

## Controle de Acesso (`src/lib/access.ts`)

Substitui o filtro por `userId` do padrão original. Toda rota que mexe em workspace ou página chama uma dessas funções no service.

```ts
import { and, eq } from 'drizzle-orm'
import { db } from '../db/client.js'
import { pages, workspaceMembers } from '../db/schema/index.js'
import { AppError } from './app-error.js'

const ROLE_LEVEL = { viewer: 1, editor: 2, owner: 3 } as const

export type WorkspaceRole = keyof typeof ROLE_LEVEL

export async function getMemberRole(workspaceId: string, userId: string) {
  const [member] = await db
    .select({ role: workspaceMembers.role })
    .from(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, userId),
      ),
    )
  return member?.role ?? null
}

export async function assertWorkspaceRole(
  workspaceId: string,
  userId: string,
  minimum: WorkspaceRole,
) {
  const role = await getMemberRole(workspaceId, userId)

  // 404 em vez de 403: quem não é membro nem fica sabendo que o workspace existe
  if (!role) throw new AppError(404, 'Workspace não encontrado')
  if (ROLE_LEVEL[role] < ROLE_LEVEL[minimum]) {
    throw new AppError(403, 'Permissão insuficiente')
  }
  return role
}

export async function assertPageRole(
  pageId: string,
  userId: string,
  minimum: WorkspaceRole,
) {
  const [page] = await db
    .select({ workspaceId: pages.workspaceId })
    .from(pages)
    .where(eq(pages.id, pageId))
  if (!page) throw new AppError(404, 'Página não encontrada')

  const role = await assertWorkspaceRole(page.workspaceId, userId, minimum)
  return { role, workspaceId: page.workspaceId }
}
```

---

## Módulo Users (padrão fixo)

### Endpoints

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| POST | `/users` | Não | Registro (nome, email, senha) |
| POST | `/users/login` | Não | Login, retorna JWT |
| GET | `/users` | Sim | Perfil do usuário (ID vem do token) |
| PATCH | `/users` | Sim | Atualizar perfil (ID vem do token) |
| DELETE | `/users` | Sim | Deletar conta (ID vem do token) |

### Regras

- Senha é hasheada com bcrypt na criação e na atualização.
- Para alterar a senha, o body deve conter `currentPassword` e `newPassword` juntos. A senha atual é verificada antes de aplicar a nova.
- Email é único.
- O `userResponseSchema` nunca expõe o campo `password`.
- Rotas autenticadas usam `request.user.sub` direto, sem `:id` na URL.
- O JWT de acesso é assinado com `{ sub: user.id, typ: 'access' }` e expira em `7d`.
- Deletar a conta remove em cascata os workspaces dos quais o usuário é dono.

### `users.schema.ts`

```ts
import { z } from 'zod'

export const createUserSchema = z.object({
  name: z.string().min(2),
  email: z.email(),
  password: z.string().min(6),
})

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(6),
})

export const updateUserSchema = z
  .object({
    name: z.string().min(2).optional(),
    email: z.email().optional(),
    currentPassword: z.string().min(6).optional(),
    newPassword: z.string().min(6).optional(),
  })
  .refine((data) => Boolean(data.newPassword) === Boolean(data.currentPassword), {
    message: 'currentPassword e newPassword devem ser informados juntos',
  })

export const userResponseSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const tokenResponseSchema = z.object({ token: z.string() })

export type CreateUserInput = z.infer<typeof createUserSchema>
export type UpdateUserInput = z.infer<typeof updateUserSchema>
export type LoginInput = z.infer<typeof loginSchema>
```

### `users.repository.ts`

```ts
import { eq } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { users } from '../../db/schema/index.js'

type NewUser = typeof users.$inferInsert
type UserUpdate = Partial<Pick<NewUser, 'name' | 'email' | 'password'>>

export async function findUserById(id: string) {
  const [user] = await db.select().from(users).where(eq(users.id, id))
  return user ?? null
}

export async function findUserByEmail(email: string) {
  const [user] = await db.select().from(users).where(eq(users.email, email))
  return user ?? null
}

export async function createUser(data: NewUser) {
  const [user] = await db.insert(users).values(data).returning()
  return user
}

export async function updateUser(id: string, data: UserUpdate) {
  const [user] = await db
    .update(users)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(users.id, id))
    .returning()
  return user ?? null
}

export async function deleteUser(id: string) {
  const [user] = await db.delete(users).where(eq(users.id, id)).returning()
  return user ?? null
}
```

### `users.service.ts`

```ts
import type { FastifyInstance } from 'fastify'
import { AppError } from '../../lib/app-error.js'
import { hashPassword, verifyPassword } from '../../lib/hash.js'
import * as repository from './users.repository.js'
import type {
  CreateUserInput,
  LoginInput,
  UpdateUserInput,
} from './users.schema.js'

export async function login(app: FastifyInstance, data: LoginInput) {
  const user = await repository.findUserByEmail(data.email)
  const valid = user && (await verifyPassword(data.password, user.password))
  if (!user || !valid) throw new AppError(401, 'Email ou senha inválidos')

  const token = app.jwt.sign(
    { sub: user.id, typ: 'access' },
    { expiresIn: '7d' },
  )
  return { token }
}

export async function getUserById(id: string) {
  const user = await repository.findUserById(id)
  if (!user) throw new AppError(404, 'Usuário não encontrado')
  return user
}

export async function createUser(data: CreateUserInput) {
  const existing = await repository.findUserByEmail(data.email)
  if (existing) throw new AppError(409, 'Email já cadastrado')

  const password = await hashPassword(data.password)
  return repository.createUser({ ...data, password })
}

export async function updateUser(id: string, data: UpdateUserInput) {
  if (data.email) {
    const existing = await repository.findUserByEmail(data.email)
    if (existing && existing.id !== id) {
      throw new AppError(409, 'Email já cadastrado')
    }
  }

  const update: { name?: string; email?: string; password?: string } = {}
  if (data.name) update.name = data.name
  if (data.email) update.email = data.email

  if (data.currentPassword && data.newPassword) {
    const current = await getUserById(id)
    const valid = await verifyPassword(data.currentPassword, current.password)
    if (!valid) throw new AppError(401, 'Senha atual incorreta')
    update.password = await hashPassword(data.newPassword)
  }

  const user = await repository.updateUser(id, update)
  if (!user) throw new AppError(404, 'Usuário não encontrado')
  return user
}

export async function deleteUser(id: string) {
  const user = await repository.deleteUser(id)
  if (!user) throw new AppError(404, 'Usuário não encontrado')
  return user
}
```

### `users.controller.ts`

```ts
import type { FastifyReply, FastifyRequest } from 'fastify'
import type {
  CreateUserInput,
  LoginInput,
  UpdateUserInput,
} from './users.schema.js'
import * as service from './users.service.js'

export async function login(
  request: FastifyRequest<{ Body: LoginInput }>,
  reply: FastifyReply,
) {
  const result = await service.login(request.server, request.body)
  return reply.send(result)
}

export async function createUser(
  request: FastifyRequest<{ Body: CreateUserInput }>,
  reply: FastifyReply,
) {
  const user = await service.createUser(request.body)
  return reply.status(201).send(user)
}

export async function getUserById(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  const user = await service.getUserById(request.user.sub)
  return reply.send(user)
}

export async function updateUser(
  request: FastifyRequest<{ Body: UpdateUserInput }>,
  reply: FastifyReply,
) {
  const user = await service.updateUser(request.user.sub, request.body)
  return reply.send(user)
}

export async function deleteUser(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  await service.deleteUser(request.user.sub)
  return reply.status(204).send()
}
```

### `users.routes.ts`

```ts
import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { authenticate } from '../../middlewares/authenticate.js'
import * as controller from './users.controller.js'
import {
  createUserSchema,
  loginSchema,
  tokenResponseSchema,
  updateUserSchema,
  userResponseSchema,
} from './users.schema.js'

const errorSchema = z.object({ message: z.string() })

export async function usersRoutes(instance: FastifyInstance) {
  const app = instance.withTypeProvider<ZodTypeProvider>()

  app.post(
    '/users',
    {
      schema: {
        tags: ['Users'],
        security: [],
        summary: 'Criar um novo usuário',
        body: createUserSchema,
        response: { 201: userResponseSchema, 409: errorSchema },
      },
    },
    controller.createUser,
  )

  app.post(
    '/users/login',
    {
      schema: {
        tags: ['Users'],
        security: [],
        summary: 'Autenticar usuário',
        description: 'Retorna um token JWT para os endpoints protegidos.',
        body: loginSchema,
        response: { 200: tokenResponseSchema, 401: errorSchema },
      },
    },
    controller.login,
  )

  app.get(
    '/users',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Users'],
        summary: 'Buscar perfil do usuário',
        response: { 200: userResponseSchema, 404: errorSchema },
      },
    },
    controller.getUserById,
  )

  app.patch(
    '/users',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Users'],
        summary: 'Atualizar usuário',
        body: updateUserSchema,
        response: {
          200: userResponseSchema,
          401: errorSchema,
          404: errorSchema,
          409: errorSchema,
        },
      },
    },
    controller.updateUser,
  )

  app.delete(
    '/users',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Users'],
        summary: 'Deletar usuário',
        description:
          'Remove o usuário autenticado e os workspaces dos quais é dono.',
        response: {
          204: z.null().describe('Usuário deletado com sucesso'),
          404: errorSchema,
        },
      },
    },
    controller.deleteUser,
  )
}
```

---

## Padrão de Módulo CRUD (escopo de workspace)

Cada entidade pertence a um workspace, não a um usuário. São os mesmos 5 arquivos do padrão original, com estas diferenças:

- **Repository** não sabe nada de permissão: filtra por `workspaceId` ou `id`.
- **Service** sempre começa com `assertWorkspaceRole` ou `assertPageRole`:
  - leitura → `'viewer'`
  - criação e edição → `'editor'`
  - gerenciar membros, excluir workspace → `'owner'`
- **Rotas de listagem e criação** ficam aninhadas (`/workspaces/:workspaceId/pages`). Rotas de item usam o id direto (`/pages/:id`).

O módulo de páginas abaixo é o exemplo de referência.

### `pages.schema.ts`

```ts
import { z } from 'zod'

export const workspaceParamsSchema = z.object({ workspaceId: z.uuid() })
export const pageParamsSchema = z.object({ id: z.uuid() })

export const createPageSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  icon: z.string().max(32).nullable().optional(),
  parentId: z.uuid().nullable().optional(),
  position: z.number().optional(),
})

export const updatePageSchema = createPageSchema

export const pageResponseSchema = z.object({
  id: z.uuid(),
  workspaceId: z.uuid(),
  parentId: z.uuid().nullable(),
  title: z.string(),
  icon: z.string().nullable(),
  position: z.number(),
  createdBy: z.uuid().nullable(),
  archivedAt: z.date().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
})

export const pageListResponseSchema = z.array(pageResponseSchema)

export type CreatePageInput = z.infer<typeof createPageSchema>
export type UpdatePageInput = z.infer<typeof updatePageSchema>
```

### `pages.repository.ts`

```ts
import { and, asc, eq, getTableColumns, isNull } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { pages } from '../../db/schema/index.js'
import type { UpdatePageInput } from './pages.schema.js'

// plainText pode ser grande e não é necessário na listagem
const { plainText: _plainText, ...pageColumns } = getTableColumns(pages)

export function listByWorkspace(workspaceId: string) {
  return db
    .select(pageColumns)
    .from(pages)
    .where(and(eq(pages.workspaceId, workspaceId), isNull(pages.archivedAt)))
    .orderBy(asc(pages.position))
}

export async function findById(id: string) {
  const [page] = await db.select(pageColumns).from(pages).where(eq(pages.id, id))
  return page ?? null
}

export async function create(data: typeof pages.$inferInsert) {
  const [page] = await db.insert(pages).values(data).returning(pageColumns)
  return page
}

export async function update(id: string, data: UpdatePageInput) {
  const [page] = await db
    .update(pages)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(pages.id, id))
    .returning(pageColumns)
  return page ?? null
}

export async function archive(id: string) {
  const [page] = await db
    .update(pages)
    .set({ archivedAt: new Date(), updatedAt: new Date() })
    .where(eq(pages.id, id))
    .returning(pageColumns)
  return page ?? null
}
```

### `pages.service.ts`

```ts
import { AppError } from '../../lib/app-error.js'
import { assertPageRole, assertWorkspaceRole } from '../../lib/access.js'
import * as repository from './pages.repository.js'
import type { CreatePageInput, UpdatePageInput } from './pages.schema.js'

async function assertValidParent(parentId: string, workspaceId: string) {
  const parent = await repository.findById(parentId)
  if (!parent || parent.workspaceId !== workspaceId) {
    throw new AppError(400, 'Página pai inválida')
  }
}

export async function list(userId: string, workspaceId: string) {
  await assertWorkspaceRole(workspaceId, userId, 'viewer')
  return repository.listByWorkspace(workspaceId)
}

export async function getById(userId: string, id: string) {
  await assertPageRole(id, userId, 'viewer')
  const page = await repository.findById(id)
  if (!page) throw new AppError(404, 'Página não encontrada')
  return page
}

export async function create(
  userId: string,
  workspaceId: string,
  data: CreatePageInput,
) {
  await assertWorkspaceRole(workspaceId, userId, 'editor')
  if (data.parentId) await assertValidParent(data.parentId, workspaceId)
  return repository.create({ ...data, workspaceId, createdBy: userId })
}

export async function update(userId: string, id: string, data: UpdatePageInput) {
  const { workspaceId } = await assertPageRole(id, userId, 'editor')
  if (data.parentId) {
    if (data.parentId === id) {
      throw new AppError(400, 'Uma página não pode ser filha de si mesma')
    }
    // TODO: impedir mover uma página para dentro de uma descendente
    await assertValidParent(data.parentId, workspaceId)
  }

  const page = await repository.update(id, data)
  if (!page) throw new AppError(404, 'Página não encontrada')
  return page
}

export async function archive(userId: string, id: string) {
  await assertPageRole(id, userId, 'editor')
  await repository.archive(id)
}
```

### `pages.controller.ts`

```ts
import type { FastifyReply, FastifyRequest } from 'fastify'
import type { CreatePageInput, UpdatePageInput } from './pages.schema.js'
import * as service from './pages.service.js'

type WorkspaceParams = { Params: { workspaceId: string } }
type PageParams = { Params: { id: string } }

export async function list(
  request: FastifyRequest<WorkspaceParams>,
  reply: FastifyReply,
) {
  const items = await service.list(request.user.sub, request.params.workspaceId)
  return reply.send(items)
}

export async function getById(
  request: FastifyRequest<PageParams>,
  reply: FastifyReply,
) {
  const page = await service.getById(request.user.sub, request.params.id)
  return reply.send(page)
}

export async function create(
  request: FastifyRequest<WorkspaceParams & { Body: CreatePageInput }>,
  reply: FastifyReply,
) {
  const page = await service.create(
    request.user.sub,
    request.params.workspaceId,
    request.body,
  )
  return reply.status(201).send(page)
}

export async function update(
  request: FastifyRequest<PageParams & { Body: UpdatePageInput }>,
  reply: FastifyReply,
) {
  const page = await service.update(
    request.user.sub,
    request.params.id,
    request.body,
  )
  return reply.send(page)
}

export async function archive(
  request: FastifyRequest<PageParams>,
  reply: FastifyReply,
) {
  await service.archive(request.user.sub, request.params.id)
  return reply.status(204).send()
}
```

### `pages.routes.ts`

```ts
import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { authenticate } from '../../middlewares/authenticate.js'
import * as controller from './pages.controller.js'
import {
  createPageSchema,
  pageListResponseSchema,
  pageParamsSchema,
  pageResponseSchema,
  updatePageSchema,
  workspaceParamsSchema,
} from './pages.schema.js'

const errorSchema = z.object({ message: z.string() })

export async function pagesRoutes(instance: FastifyInstance) {
  const app = instance.withTypeProvider<ZodTypeProvider>()

  app.addHook('onRequest', authenticate)

  app.get(
    '/workspaces/:workspaceId/pages',
    {
      schema: {
        tags: ['Pages'],
        summary: 'Listar a árvore de páginas do workspace',
        params: workspaceParamsSchema,
        response: { 200: pageListResponseSchema, 404: errorSchema },
      },
    },
    controller.list,
  )

  app.post(
    '/workspaces/:workspaceId/pages',
    {
      schema: {
        tags: ['Pages'],
        summary: 'Criar página',
        params: workspaceParamsSchema,
        body: createPageSchema,
        response: {
          201: pageResponseSchema,
          400: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    controller.create,
  )

  app.get(
    '/pages/:id',
    {
      schema: {
        tags: ['Pages'],
        summary: 'Buscar página',
        params: pageParamsSchema,
        response: { 200: pageResponseSchema, 404: errorSchema },
      },
    },
    controller.getById,
  )

  app.patch(
    '/pages/:id',
    {
      schema: {
        tags: ['Pages'],
        summary: 'Renomear, mover ou trocar ícone',
        params: pageParamsSchema,
        body: updatePageSchema,
        response: {
          200: pageResponseSchema,
          400: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    controller.update,
  )

  app.delete(
    '/pages/:id',
    {
      schema: {
        tags: ['Pages'],
        summary: 'Arquivar página',
        params: pageParamsSchema,
        response: {
          204: z.null().describe('Página arquivada'),
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    controller.archive,
  )
}
```

### Demais módulos (gerar seguindo o mesmo padrão)

| Módulo | Endpoints | Papel mínimo | Observação |
|---|---|---|---|
| **workspaces** | `GET /workspaces`, `POST /workspaces`, `PATCH /workspaces/:id`, `DELETE /workspaces/:id` | viewer / owner | Criar o workspace e inserir o criador como `owner` em `workspace_members` **na mesma transação** (`db.transaction`). A listagem faz join com `workspace_members`. |
| **members** | `GET /workspaces/:workspaceId/members`, `POST` (por email), `PATCH /workspaces/:workspaceId/members/:userId`, `DELETE` | viewer / owner | Não permitir remover nem rebaixar o último `owner`. Ao remover alguém, desconectar os WebSockets dele. |
| **snapshots** | `GET /pages/:id/snapshots`, `POST /pages/:id/snapshots/:snapshotId/restore` | viewer / editor | Num CRDT não dá para "voltar no tempo" substituindo o estado. No MVP, restaurar = criar uma **página nova** a partir do snapshot. |
| **share-links** | `POST /pages/:id/share-links`, `DELETE /share-links/:id`, `POST /share/:token/ticket` (pública) | editor | Gerar o token com `generateToken()`, salvar só `hashToken(token)` e devolver o token puro uma única vez. A rota pública busca pelo hash, confere `expiresAt` e emite um ticket com `sub: "share:<id>"` e o `role` do link. |

---

## Módulo Collab (tempo real)

Este módulo não segue o padrão CRUD. Ele mantém um `Y.Doc` em memória por página aberta, sincroniza os clientes conectados e persiste as alterações no Postgres.

### Fluxo de conexão

1. O front chama `POST /collab/ticket` com o token de acesso e recebe um **ticket** (JWT de 60 segundos com `pageId` e `role`).
2. O front abre `wss://api/collab/:pageId?ticket=...`. O navegador não permite enviar o header `Authorization` num WebSocket, por isso o ticket vai na URL. Como ele expira rápido, o risco de aparecer em logs é pequeno.
3. O servidor valida o ticket, carrega o documento (snapshot + updates) e inicia o protocolo de sync do Yjs.
4. Cada update recebido é aplicado em memória, repassado aos outros clientes e gravado em lote no banco.
5. Updates enviados por um `viewer` são **descartados no servidor**.
6. Quando a última pessoa sai, o servidor espera 30 segundos, salva, compacta e libera a memória.

No front, com o `y-websocket`:

```ts
const { ticket } = await api.post('/collab/ticket', { pageId })
const provider = new WebsocketProvider(`${WS_URL}/collab`, pageId, doc, {
  params: { ticket },
})
```

> O ticket vale 60 segundos. Se a conexão cair depois disso, o front precisa buscar um ticket novo antes de reconectar (atualizando os parâmetros do provider ou recriando-o).

O nome do fragmento XML usado pelo editor precisa ser igual no front e no back. Defina uma constante compartilhada (`'document-store'` abaixo) e passe o mesmo fragmento ao BlockNote: `fragment: doc.getXmlFragment('document-store')`.

### `collab.schema.ts`

```ts
import { z } from 'zod'

export const ticketBodySchema = z.object({ pageId: z.uuid() })

export const ticketResponseSchema = z.object({
  ticket: z.string(),
  expiresIn: z.number().describe('Validade em segundos'),
})

export const collabParamsSchema = z.object({ pageId: z.uuid() })
export const collabQuerySchema = z.object({ ticket: z.string() })
```

### `collab.service.ts`

```ts
import type { FastifyInstance } from 'fastify'
import { assertPageRole } from '../../lib/access.js'

export const TICKET_TTL_SECONDS = 60

export type CollabRole = 'owner' | 'editor' | 'viewer'

type CollabTicket = {
  sub: string
  typ: 'collab'
  pageId: string
  role: CollabRole
}

export async function issueTicket(
  app: FastifyInstance,
  userId: string,
  pageId: string,
) {
  const { role } = await assertPageRole(pageId, userId, 'viewer')
  return app.jwt.sign(
    { sub: userId, typ: 'collab', pageId, role },
    { expiresIn: `${TICKET_TTL_SECONDS}s` },
  )
}

export function verifyTicket(
  app: FastifyInstance,
  ticket: string,
  pageId: string,
): CollabTicket | null {
  try {
    const payload = app.jwt.verify<CollabTicket>(ticket)
    if (payload.typ !== 'collab' || payload.pageId !== pageId) return null
    return payload
  } catch {
    return null
  }
}
```

### `collab.persistence.ts`

```ts
import { and, asc, desc, eq, lte, max } from 'drizzle-orm'
import * as Y from 'yjs'
import { db } from '../../db/client.js'
import { pages, pageSnapshots, pageUpdates } from '../../db/schema/index.js'

export async function loadPage(pageId: string) {
  const [snapshot] = await db
    .select({ state: pageSnapshots.state })
    .from(pageSnapshots)
    .where(eq(pageSnapshots.pageId, pageId))
    .orderBy(desc(pageSnapshots.createdAt))
    .limit(1)

  const rows = await db
    .select({ update: pageUpdates.update })
    .from(pageUpdates)
    .where(eq(pageUpdates.pageId, pageId))
    .orderBy(asc(pageUpdates.id))

  const parts = [
    ...(snapshot ? [snapshot.state] : []),
    ...rows.map((row) => row.update),
  ]

  return {
    state: parts.length > 0 ? Y.mergeUpdates(parts) : null,
    updatesSinceSnapshot: rows.length,
  }
}

export async function appendUpdate(pageId: string, update: Uint8Array) {
  await db.insert(pageUpdates).values({ pageId, update })
}

/**
 * Grava um snapshot com o estado completo e apaga os updates que ele cobre.
 * Precisa rodar em série com appendUpdate (ver fila em SharedDoc): assim todo
 * update com id <= maxId já estava aplicado no doc quando o estado foi gerado.
 */
export async function compact(
  pageId: string,
  state: Uint8Array,
  plainText: string,
) {
  await db.transaction(async (tx) => {
    const [{ maxId }] = await tx
      .select({ maxId: max(pageUpdates.id) })
      .from(pageUpdates)
      .where(eq(pageUpdates.pageId, pageId))

    await tx.insert(pageSnapshots).values({ pageId, state })

    if (maxId !== null) {
      await tx
        .delete(pageUpdates)
        .where(and(eq(pageUpdates.pageId, pageId), lte(pageUpdates.id, maxId)))
    }

    await tx
      .update(pages)
      .set({ plainText, updatedAt: new Date() })
      .where(eq(pages.id, pageId))
  })
}
```

### `shared-doc.ts`

```ts
import type { FastifyBaseLogger } from 'fastify'
import * as decoding from 'lib0/decoding'
import * as encoding from 'lib0/encoding'
import type { RawData, WebSocket } from 'ws'
import * as awarenessProtocol from 'y-protocols/awareness'
import * as syncProtocol from 'y-protocols/sync'
import * as Y from 'yjs'
import * as persistence from './collab.persistence.js'
import type { CollabRole } from './collab.service.js'

const MESSAGE_SYNC = 0
const MESSAGE_AWARENESS = 1
const PERSISTENCE_ORIGIN = Symbol('persistence')

const FLUSH_INTERVAL_MS = 2_000 // agrupa updates antes de gravar
const COMPACT_EVERY = 200 // gravações até gerar um snapshot
const PING_INTERVAL_MS = 30_000

export const EDITOR_FRAGMENT = 'document-store' // igual ao do front

type Connection = { role: CollabRole; awarenessIds: Set<number> }

type AwarenessChange = {
  added: number[]
  updated: number[]
  removed: number[]
}

function toUint8Array(data: RawData) {
  if (Array.isArray(data)) return new Uint8Array(Buffer.concat(data))
  return new Uint8Array(data as ArrayBuffer)
}

function extractPlainText(doc: Y.Doc) {
  return doc
    .getXmlFragment(EDITOR_FRAGMENT)
    .toString()
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100_000)
}

export class SharedDoc {
  readonly doc = new Y.Doc()
  readonly awareness = new awarenessProtocol.Awareness(this.doc)
  onIdle: () => void = () => {}

  private readonly connections = new Map<WebSocket, Connection>()
  private pendingUpdates: Uint8Array[] = []
  private flushTimer: NodeJS.Timeout | null = null
  private updatesSinceSnapshot = 0
  // Fila que garante que gravações e compactações nunca rodam em paralelo
  private queue: Promise<void> = Promise.resolve()

  private constructor(
    readonly pageId: string,
    private readonly log: FastifyBaseLogger,
  ) {
    this.awareness.setLocalState(null) // o servidor não tem cursor
    this.doc.on('update', this.onDocUpdate)
    this.awareness.on('update', this.onAwarenessUpdate)
  }

  static async load(pageId: string, log: FastifyBaseLogger) {
    const shared = new SharedDoc(pageId, log)
    const { state, updatesSinceSnapshot } = await persistence.loadPage(pageId)
    if (state) Y.applyUpdate(shared.doc, state, PERSISTENCE_ORIGIN)
    shared.updatesSinceSnapshot = updatesSinceSnapshot
    return shared
  }

  get size() {
    return this.connections.size
  }

  addConnection(socket: WebSocket, role: CollabRole) {
    this.connections.set(socket, { role, awarenessIds: new Set() })

    socket.on('message', (data: RawData) =>
      this.handleMessage(socket, toUint8Array(data)),
    )
    socket.on('close', () => this.removeConnection(socket))

    // Detecta conexões mortas (ex.: notebook que entrou em suspensão)
    let alive = true
    socket.on('pong', () => {
      alive = true
    })
    const ping = setInterval(() => {
      if (!alive) return socket.terminate()
      alive = false
      socket.ping()
    }, PING_INTERVAL_MS)
    socket.on('close', () => clearInterval(ping))

    // Passo 1 do sync: "este é o meu vetor de estado, me mande o que falta"
    const encoder = encoding.createEncoder()
    encoding.writeVarUint(encoder, MESSAGE_SYNC)
    syncProtocol.writeSyncStep1(encoder, this.doc)
    this.send(socket, encoding.toUint8Array(encoder))

    // Envia quem já está na página (cursores e nomes)
    const states = this.awareness.getStates()
    if (states.size > 0) {
      const awarenessEncoder = encoding.createEncoder()
      encoding.writeVarUint(awarenessEncoder, MESSAGE_AWARENESS)
      encoding.writeVarUint8Array(
        awarenessEncoder,
        awarenessProtocol.encodeAwarenessUpdate(this.awareness, [
          ...states.keys(),
        ]),
      )
      this.send(socket, encoding.toUint8Array(awarenessEncoder))
    }
  }

  handleMessage(socket: WebSocket, data: Uint8Array) {
    const conn = this.connections.get(socket)
    if (!conn) return

    try {
      const decoder = decoding.createDecoder(data)
      const messageType = decoding.readVarUint(decoder)

      if (messageType === MESSAGE_SYNC) {
        // Viewer pode pedir o estado (step 1), mas não pode enviar alterações
        if (
          conn.role === 'viewer' &&
          decoding.peekVarUint(decoder) !== syncProtocol.messageYjsSyncStep1
        ) {
          return
        }

        const encoder = encoding.createEncoder()
        encoding.writeVarUint(encoder, MESSAGE_SYNC)
        syncProtocol.readSyncMessage(decoder, encoder, this.doc, socket)
        if (encoding.length(encoder) > 1) {
          this.send(socket, encoding.toUint8Array(encoder))
        }
      } else if (messageType === MESSAGE_AWARENESS) {
        awarenessProtocol.applyAwarenessUpdate(
          this.awareness,
          decoding.readVarUint8Array(decoder),
          socket,
        )
      }
    } catch (error) {
      this.log.warn({ err: error, pageId: this.pageId }, 'mensagem inválida')
      socket.close(1007, 'invalid message')
    }
  }

  /** Grava os updates pendentes (e compacta, se for a hora). */
  flush() {
    return this.enqueueTask(async () => {
      if (this.flushTimer) {
        clearTimeout(this.flushTimer)
        this.flushTimer = null
      }
      if (this.pendingUpdates.length === 0) return

      const batch = this.pendingUpdates
      this.pendingUpdates = []
      try {
        await persistence.appendUpdate(this.pageId, Y.mergeUpdates(batch))
      } catch (error) {
        this.pendingUpdates.unshift(...batch) // tenta de novo no próximo flush
        throw error
      }

      this.updatesSinceSnapshot += 1
      if (this.updatesSinceSnapshot >= COMPACT_EVERY) await this.compactNow()
    })
  }

  /** Salva tudo, gera um snapshot e libera a memória. */
  async destroy() {
    await this.flush()
    await this.enqueueTask(() => this.compactNow())
    this.awareness.destroy()
    this.doc.destroy()
  }

  private async compactNow() {
    await persistence.compact(
      this.pageId,
      Y.encodeStateAsUpdate(this.doc),
      extractPlainText(this.doc),
    )
    this.updatesSinceSnapshot = 0
  }

  private enqueueTask(task: () => Promise<void>) {
    const run = this.queue.then(task)
    this.queue = run.catch((error) =>
      this.log.error({ err: error, pageId: this.pageId }, 'falha ao persistir'),
    )
    return run
  }

  private onDocUpdate = (update: Uint8Array, origin: unknown) => {
    if (origin !== PERSISTENCE_ORIGIN) {
      this.pendingUpdates.push(update)
      this.flushTimer ??= setTimeout(() => {
        this.flush().catch(() => {}) // erro já registrado na fila
      }, FLUSH_INTERVAL_MS)
    }

    const encoder = encoding.createEncoder()
    encoding.writeVarUint(encoder, MESSAGE_SYNC)
    syncProtocol.writeUpdate(encoder, update)
    this.broadcast(encoding.toUint8Array(encoder))
  }

  private onAwarenessUpdate = (
    { added, updated, removed }: AwarenessChange,
    origin: unknown,
  ) => {
    const conn = this.connections.get(origin as WebSocket)
    if (conn) {
      for (const id of added) conn.awarenessIds.add(id)
      for (const id of removed) conn.awarenessIds.delete(id)
    }

    const encoder = encoding.createEncoder()
    encoding.writeVarUint(encoder, MESSAGE_AWARENESS)
    encoding.writeVarUint8Array(
      encoder,
      awarenessProtocol.encodeAwarenessUpdate(this.awareness, [
        ...added,
        ...updated,
        ...removed,
      ]),
    )
    this.broadcast(encoding.toUint8Array(encoder))
  }

  private removeConnection(socket: WebSocket) {
    const conn = this.connections.get(socket)
    if (!conn) return
    this.connections.delete(socket)

    // Remove o cursor de quem saiu
    awarenessProtocol.removeAwarenessStates(
      this.awareness,
      [...conn.awarenessIds],
      null,
    )
    if (this.connections.size === 0) this.onIdle()
  }

  private send(socket: WebSocket, message: Uint8Array) {
    if (socket.readyState !== socket.OPEN) {
      this.removeConnection(socket)
      return
    }
    socket.send(message, (error) => {
      if (error) this.removeConnection(socket)
    })
  }

  private broadcast(message: Uint8Array) {
    for (const socket of this.connections.keys()) this.send(socket, message)
  }
}
```

### `doc-manager.ts`

```ts
import type { FastifyBaseLogger } from 'fastify'
import { SharedDoc } from './shared-doc.js'

const IDLE_UNLOAD_MS = 30_000

const docs = new Map<string, Promise<SharedDoc>>()
const unloadTimers = new Map<string, NodeJS.Timeout>()
const unloading = new Map<string, Promise<void>>()

export async function acquire(pageId: string, log: FastifyBaseLogger) {
  const timer = unloadTimers.get(pageId)
  if (timer) {
    clearTimeout(timer)
    unloadTimers.delete(pageId)
  }

  // Se a página está sendo salva e descarregada, espera terminar antes de
  // recarregar. Senão o novo doc seria lido sem as últimas alterações.
  await unloading.get(pageId)

  let entry = docs.get(pageId)
  if (!entry) {
    entry = SharedDoc.load(pageId, log).then((shared) => {
      shared.onIdle = () => scheduleUnload(pageId)
      return shared
    })
    docs.set(pageId, entry)
    entry.catch(() => docs.delete(pageId))
  }
  return entry
}

function scheduleUnload(pageId: string) {
  const timer = setTimeout(async () => {
    unloadTimers.delete(pageId)
    const entry = docs.get(pageId)
    if (!entry) return

    const shared = await entry
    if (shared.size > 0) return

    docs.delete(pageId)
    const task = shared.destroy().finally(() => unloading.delete(pageId))
    unloading.set(pageId, task)
    await task.catch(() => {}) // erro já registrado pelo SharedDoc
  }, IDLE_UNLOAD_MS)
  unloadTimers.set(pageId, timer)
}

/** Usado no desligamento do servidor: salva todas as páginas abertas. */
export async function closeAll() {
  for (const timer of unloadTimers.values()) clearTimeout(timer)
  unloadTimers.clear()

  const entries = [...docs.values()]
  docs.clear()
  await Promise.allSettled(
    entries.map(async (entry) => (await entry).destroy()),
  )
  await Promise.allSettled(unloading.values())
}
```

### `collab.routes.ts`

```ts
import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import type { RawData } from 'ws'
import { authenticate } from '../../middlewares/authenticate.js'
import * as docManager from './doc-manager.js'
import {
  collabParamsSchema,
  collabQuerySchema,
  ticketBodySchema,
  ticketResponseSchema,
} from './collab.schema.js'
import * as service from './collab.service.js'

const errorSchema = z.object({ message: z.string() })

export async function collabRoutes(instance: FastifyInstance) {
  const app = instance.withTypeProvider<ZodTypeProvider>()

  app.addHook('onClose', async () => {
    await docManager.closeAll()
  })

  app.post(
    '/collab/ticket',
    {
      onRequest: [authenticate],
      schema: {
        tags: ['Collab'],
        summary: 'Gerar ticket de conexão WebSocket',
        description: 'Ticket de 60 segundos para abrir /collab/:pageId.',
        body: ticketBodySchema,
        response: { 200: ticketResponseSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const ticket = await service.issueTicket(
        app,
        request.user.sub,
        request.body.pageId,
      )
      return reply.send({ ticket, expiresIn: service.TICKET_TTL_SECONDS })
    },
  )

  app.get(
    '/collab/:pageId',
    {
      websocket: true,
      schema: {
        hide: true, // WebSocket não aparece no Swagger
        params: collabParamsSchema,
        querystring: collabQuerySchema,
      },
    },
    (socket, request) => {
      const { pageId } = request.params
      const { ticket } = request.query

      // O handler é síncrono, mas carregar o doc é assíncrono. Mensagens
      // que chegarem nesse meio-tempo ficam guardadas para não se perderem.
      const early: RawData[] = []
      const bufferEarly = (data: RawData) => early.push(data)
      socket.on('message', bufferEarly)

      const setup = async () => {
        const payload = service.verifyTicket(app, ticket, pageId)
        if (!payload) {
          socket.close(4401, 'unauthorized')
          return
        }

        const shared = await docManager.acquire(pageId, request.log)
        socket.off('message', bufferEarly)
        shared.addConnection(socket, payload.role)
        for (const data of early) {
          socket.emit('message', data, true)
        }
      }

      setup().catch((error) => {
        request.log.error({ err: error, pageId }, 'falha ao abrir documento')
        socket.close(1011, 'internal error')
      })
    },
  )
}
```

**Códigos de fechamento usados:** `4401` ticket inválido ou expirado (o front deve buscar outro), `1007` mensagem malformada, `1011` erro interno.

**Decisões técnicas que valem uma seção no README:**
- Por que CRDT (Yjs) e não OT: não precisa de um servidor central decidindo a ordem das operações, e o modo offline sai de graça.
- Persistência em lote (a cada 2 s) + snapshot a cada 200 gravações, em vez de gravar a cada tecla.
- A fila em `SharedDoc` serializa gravação e compactação. Sem ela, um update gravado no meio da compactação poderia ser apagado sem estar no snapshot.
- Permissão aplicada no servidor: o `viewer` recebe o documento, mas seus updates são descartados.
- O ticket separado do token de acesso, com o campo `typ` impedindo a troca de um pelo outro.

---

## Testes

### `vitest.config.ts`

```ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globalSetup: ['./test/global-setup.ts'],
    fileParallelism: false, // um único banco para todos os arquivos
    hookTimeout: 120_000, // a primeira execução baixa a imagem do Postgres
    env: {
      NODE_ENV: 'test',
      JWT_SECRET_KEY: 'chave-de-teste-com-mais-de-32-caracteres!!',
      BASE_URL: 'http://localhost:3333',
      WEB_URL: 'http://localhost:3000',
    },
  },
})
```

### `test/global-setup.ts`

Sobe um Postgres de verdade em container, aplica as migrations e expõe a URL para os testes.

```ts
import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from '@testcontainers/postgresql'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool } from 'pg'

let container: StartedPostgreSqlContainer

export async function setup() {
  container = await new PostgreSqlContainer('postgres:18').start()
  process.env.DATABASE_URL = container.getConnectionUri()

  const pool = new Pool({ connectionString: process.env.DATABASE_URL })
  await migrate(drizzle(pool), { migrationsFolder: './migrations' })
  await pool.end()
}

export async function teardown() {
  await container?.stop()
}
```

### `src/modules/collab/convergence.test.ts`

Teste puro do CRDT: duas pessoas editando offline chegam ao mesmo resultado.

```ts
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

describe('convergência do CRDT', () => {
  it('junta edições offline concorrentes no mesmo resultado', () => {
    const base = new Y.Doc()
    base.getText('t').insert(0, 'viagem para o Rio')

    const ana = new Y.Doc()
    const bruno = new Y.Doc()
    Y.applyUpdate(ana, Y.encodeStateAsUpdate(base))
    Y.applyUpdate(bruno, Y.encodeStateAsUpdate(base))

    // Os dois editam sem conexão
    const anaText = ana.getText('t')
    anaText.insert(anaText.length, ' em março')
    bruno.getText('t').insert(0, 'Nossa ')

    // Reconectam: cada um manda só o que o outro não tem
    const fromAna = Y.encodeStateAsUpdate(ana, Y.encodeStateVector(bruno))
    const fromBruno = Y.encodeStateAsUpdate(bruno, Y.encodeStateVector(ana))
    Y.applyUpdate(bruno, fromAna)
    Y.applyUpdate(ana, fromBruno)

    expect(ana.getText('t').toString()).toBe(bruno.getText('t').toString())
    expect(ana.getText('t').toString()).toBe('Nossa viagem para o Rio em março')
  })
})
```

### `src/modules/collab/collab.test.ts`

Teste de integração com WebSocket e banco reais.

```ts
import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import * as encoding from 'lib0/encoding'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { WebSocket } from 'ws'
import * as syncProtocol from 'y-protocols/sync'
import * as Y from 'yjs'
import { buildApp } from '../../app.js'
import { db } from '../../db/client.js'
import { pages, users, workspaces } from '../../db/schema/index.js'
import { loadPage } from './collab.persistence.js'
import { acquire } from './doc-manager.js'
import type { CollabRole } from './collab.service.js'

const app = buildApp()
let pageId: string
let userId: string

function ticketFor(role: CollabRole) {
  return app.jwt.sign(
    { sub: userId, typ: 'collab', pageId, role },
    { expiresIn: '60s' },
  )
}

function connect(ticket: string) {
  return app.injectWS(`/collab/${pageId}?ticket=${ticket}`)
}

function sendUpdate(socket: WebSocket, doc: Y.Doc) {
  const encoder = encoding.createEncoder()
  encoding.writeVarUint(encoder, 0) // MESSAGE_SYNC
  syncProtocol.writeUpdate(encoder, Y.encodeStateAsUpdate(doc))
  socket.send(encoding.toUint8Array(encoder))
}

beforeAll(async () => {
  await app.ready()
  const [user] = await db
    .insert(users)
    .values({ name: 'Ana', email: `ana-${randomUUID()}@teste.com`, password: 'x' })
    .returning()
  const [workspace] = await db
    .insert(workspaces)
    .values({ name: 'Teste', ownerId: user.id })
    .returning()
  const [page] = await db
    .insert(pages)
    .values({ workspaceId: workspace.id })
    .returning()
  userId = user.id
  pageId = page.id
})

afterAll(async () => {
  await app.close()
})

describe('collab', () => {
  it('rejeita ticket inválido com código 4401', async () => {
    const socket = await connect('ticket-falso')
    const code = await new Promise<number>((resolve) =>
      socket.on('close', resolve),
    )
    expect(code).toBe(4401)
  })

  it('descarta updates de um viewer', async () => {
    const socket = await connect(ticketFor('viewer'))
    const local = new Y.Doc()
    local.getText('t').insert(0, 'invasão')
    sendUpdate(socket, local)

    await sleep(200)
    const shared = await acquire(pageId, app.log)
    expect(shared.doc.getText('t').toString()).toBe('')
    socket.terminate()
  })

  it('aplica e persiste updates de um editor', async () => {
    const socket = await connect(ticketFor('editor'))
    const local = new Y.Doc()
    local.getText('t').insert(0, 'olá')
    sendUpdate(socket, local)

    const shared = await acquire(pageId, app.log)
    await vi.waitFor(() =>
      expect(shared.doc.getText('t').toString()).toBe('olá'),
    )

    // Força a gravação e confere lendo direto do banco
    await shared.flush()
    const { state } = await loadPage(pageId)
    const reloaded = new Y.Doc()
    if (state) Y.applyUpdate(reloaded, state)
    expect(reloaded.getText('t').toString()).toBe('olá')
    socket.terminate()
  })
})
```

> O `injectWS` vem do `@fastify/websocket` e abre uma conexão sem subir o servidor numa porta. Outros testes que valem a pena: reiniciar o app e confirmar que o documento volta igual, e um E2E com Playwright com dois navegadores digitando na mesma página (grave em GIF para o README).

---

## CI (`.github/workflows/ci.yml`)

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:

jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with:
          node-version: 26
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm test # o runner do GitHub já tem Docker para o Testcontainers
```

---

## Deploy

### Por que não Vercel

O padrão original rodava o Fastify como função serverless na Vercel. Isso não funciona aqui: funções serverless não mantêm conexões WebSocket abertas, e o servidor guarda os documentos em memória entre as requisições. O backend precisa de um **processo contínuo**. O front em Next continua na Vercel normalmente.

### Onde hospedar

Qualquer serviço que rode um container ou processo contínuo com WebSocket: **Railway**, **Render** ou **Fly.io**. Todos aceitam o `Dockerfile` acima. O banco pode ficar no próprio serviço ou num Postgres gerenciado (Neon, Supabase etc.).

### Variáveis de ambiente

```
DATABASE_URL=postgresql://...
JWT_SECRET_KEY=...            # pelo menos 32 caracteres
BASE_URL=https://api.seu-dominio.com
WEB_URL=https://seu-front.vercel.app
PORT=3333                     # alguns serviços definem sozinhos
```

### Fluxo de deploy

1. Push para o repositório → o serviço faz o build da imagem.
2. Ao iniciar, o container roda `dist/scripts/migrate.js` (aplica as migrations) e depois `dist/server.js`.
3. Ao reiniciar (novo deploy), o servidor recebe `SIGTERM`, salva os documentos abertos e encerra.

> **Uma instância só** no MVP: os documentos ficam na memória do processo. Para rodar várias instâncias, é preciso repassar os updates entre elas com Redis pub/sub (próximo passo natural).

---

## Convenções

- **Colunas no banco**: snake_case (`workspace_id`, `created_at`)
- **Campos no código**: camelCase (`workspaceId`, `createdAt`)
- **Imports relativos**: sempre com `.js` no final (`'./app.js'`), exigência do ESM com `nodenext`
- **Zod**: `import { z } from 'zod'`
- **Rotas públicas**: `security: []` no schema
- **Rotas autenticadas**: `onRequest: [authenticate]` por rota, ou `app.addHook('onRequest', authenticate)` no módulo inteiro
- **Erros**: lançar `AppError(statusCode, message)` de `src/lib/app-error.ts`. O `setErrorHandler` responde `{ message }`.
- **Acesso**: todo service de workspace/página começa com `assertWorkspaceRole` ou `assertPageRole`. Quem não é membro recebe 404.
- **Delete cascade**: entidades filhas usam `onDelete: 'cascade'`; referências a autor usam `onDelete: 'set null'`
- **Timestamps**: `createdAt` com `defaultNow()`, `updatedAt` atualizado manualmente com `new Date()` no repository
- **Páginas não são apagadas**: `DELETE` arquiva (`archivedAt`). O conteúdo continua recuperável.

---

## Como Usar

1. Informe as tabelas (formato Prisma ou descrição dos campos) e a que workspace ou página elas pertencem.
2. Gero o schema Drizzle, o módulo completo (5 arquivos, com checagem de papel) e o registro nas rotas.
3. Rode `npm run db:generate` para gerar a migration.
4. Rode `npm run db:migrate` para aplicar no banco local.
5. Rode `npm test` antes de fazer push.
