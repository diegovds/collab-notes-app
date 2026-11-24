# CLAUDE.md

Backend do editor colaborativo em blocos (estilo Notion simplificado): Fastify 5 + TypeScript 7 + Drizzle + PostgreSQL 18, com sincronização em tempo real via Yjs + WebSocket.

## Fonte da verdade: `instrucoes-backend.md`

**Siga sempre o [instrucoes-backend.md](instrucoes-backend.md).** Ele define stack, versões, estrutura de pastas, código base de cada arquivo, schema do banco, padrões de módulo, testes, CI e deploy.

- Antes de criar ou alterar qualquer arquivo, leia a seção correspondente do documento e reproduza o código e os padrões descritos lá.
- Não troque bibliotecas, versões ou a estrutura de pastas por conta própria. Se algo no documento parecer errado ou não funcionar, avise e pergunte antes de divergir.
- Para módulos novos, siga o "Padrão de Módulo CRUD (escopo de workspace)" usando o módulo `pages` como referência. O módulo `collab` tem estrutura própria.
- Quando o usuário informar tabelas novas, siga a seção "Como Usar": schema Drizzle + módulo completo (5 arquivos, com checagem de papel) + registro em `src/routes/index.ts`.
- **Todo módulo vem com testes** (decisão do projeto, não está no documento): além dos 5 arquivos, criar `<modulo>.test.ts` na pasta do módulo, testando via `app.inject()` com o banco do Testcontainers. Cobrir caminho feliz, validação (400), sem token (401), papel insuficiente (403), não membro / inexistente (404). Usar `users.test.ts` e `workspaces.test.ts` como referência. Nomes dos testes (`it(...)`) em **inglês**; as mensagens de erro da API continuam em português.

## Comandos

```bash
docker compose up -d     # sobe o Postgres local
npm run dev              # servidor em watch (carrega .env)
npm run db:generate      # gera migration a partir do schema
npm run db:migrate       # aplica migrations no banco local
npm run lint             # Biome (lint:fix para corrigir)
npm run typecheck        # tsc --noEmit
npm test                 # Vitest + Testcontainers (precisa de Docker)
```

Antes de considerar uma tarefa concluída, rode `npm run lint`, `npm run typecheck` e `npm test`.

## Regras que não podem ser esquecidas

- **ESM**: `"type": "module"`; imports relativos sempre terminam em `.js` (`'./app.js'`).
- **Lint é Biome**, não ESLint (TypeScript 7 não tem API programática). A configuração fica no `biome.json` da **raiz do repositório** (`root: true`); o `biome.json` do backend só faz `extends: "//"`. Isso é exigido pelo Biome 2 porque o git está na pasta pai. Regras e estilo mudam na raiz.
- **Hash de senha** com `bcryptjs` via `src/lib/hash.ts` (não usar `fastify-bcrypt`).
- **App** é criado por `buildApp()` em `src/app.ts` (sem singleton), para os testes criarem instâncias isoladas.
- **Erros**: lançar `AppError(statusCode, message)` de `src/lib/app-error.ts`; o `setErrorHandler` responde `{ message }`.
- **Acesso**: recursos pertencem a um **workspace**, não a um usuário. Todo service de workspace/página começa com `assertWorkspaceRole` ou `assertPageRole` (`src/lib/access.ts`):
  - leitura → `viewer`; criação/edição → `editor`; membros e excluir workspace → `owner`.
  - Quem não é membro recebe **404**, não 403.
- **Repository** não sabe nada de permissão; só filtra por `workspaceId` ou `id`.
- **Rotas**: listagem/criação aninhadas (`/workspaces/:workspaceId/pages`); item pelo id (`/pages/:id`). Públicas têm `security: []`; autenticadas usam `onRequest: [authenticate]`. Rotas de usuário usam `request.user.sub`, sem `:id` na URL.
- **Banco**: colunas snake_case, campos camelCase; filhas com `onDelete: 'cascade'`, autor com `onDelete: 'set null'`; `createdAt` com `defaultNow()`, `updatedAt` setado manualmente com `new Date()` no repository; relações todas em `relations.ts`.
- **Banco (fora do documento, revisado com a skill `supabase-postgres-best-practices`)**: toda FK tem índice começando por ela; FK nova precisa de índice próprio. **Índices novos em tabelas existentes não ficam na migration do Drizzle** (ela roda numa transação e `CREATE INDEX` comum bloqueia escritas): declare no schema, rode `db:generate`, tire os `CREATE INDEX` do SQL gerado e coloque em `migrations/concurrent/<mesmo nome>.sql` como `CREATE INDEX CONCURRENTLY IF NOT EXISTS "nome" ...`. **`CHECK`/FK novos em tabela existente** vão na migration do Drizzle com `NOT VALID` (instantâneo, vale para linhas novas) e o par `ALTER TABLE "tabela" VALIDATE CONSTRAINT "nome"` vai em `migrations/concurrent/` (confere as antigas sem bloquear escritas). Só esses dois comandos são aceitos lá. Motivo: o migrator do Drizzle aplica **todas as migrations pendentes numa única transação**, então pôr o `VALIDATE` noutra migration do Drizzle não reduz o lock. O `migrate.ts` (e o `test/global-setup.ts`) roda `migrations/concurrent/` depois do Drizzle, fora de transação, em todo deploy (idempotente), recriando índices deixados inválidos por falha (`src/db/migrate-concurrent.ts`). O Pool das migrations do Drizzle tem `lock_timeout` de 5 s; o executor concorrente zera `lock_timeout` e `statement_timeout`, porque o `CONCURRENTLY` precisa esperar transações em andamento. O `Pool` do app tem `statement_timeout` de 15 s e `idle_in_transaction_session_timeout` de 30 s. Email é sempre minúsculo: `z.email().toLowerCase()` nos schemas e `CHECK users_email_lowercase` no banco. Pendente de decisão: retenção e paginação de `page_snapshots`.
- **Páginas não são apagadas**: `DELETE` preenche `archivedAt`. Fora do documento: arquivar leva a subárvore inteira; mover para dentro de uma descendente é recusado (400); pai arquivado é recusado (400); há lixeira (`GET /workspaces/:workspaceId/pages/archived`) e `POST /pages/:id/restore`, que restaura a página e as subpáginas arquivadas junto com ela (mesmo `archived_at`) e manda para a raiz se o pai ainda estiver arquivado. `PATCH` em página arquivada é recusado (400). Toda mudança de estrutura da árvore (criar, editar/mover, arquivar, restaurar) roda dentro de `withTreeLock(workspaceId, ...)` (`pg_advisory_xact_lock` por workspace), para que movimentos simultâneos não criem ciclos.
- **Snapshots** (`page_snapshots`, criados pela compactação do collab: a cada 200 gravações e quando a página é descarregada da memória): `GET /pages/:id/snapshots` (viewer) lista as versões sem o estado binário (`id`, `pageId`, `size`, `createdAt`). `POST /pages/:id/snapshots/:snapshotId/restore` (editor) cria uma **página nova** "<título> (restaurada)" — como o documento manda. Fora do documento: fica ao lado da original (mesmo pai; raiz se o pai estiver arquivado), roda dentro de `withTreeLock`, grava o estado como primeiro snapshot da página nova e preenche `plainText` com `extractPlainText` de `shared-doc.ts`. A original não muda.
- **Share links**: `POST /pages/:id/share-links` (editor; `role` editor|viewer, padrão viewer; `expiresAt` opcional, precisa estar no futuro) devolve o token puro uma única vez; o banco guarda só `hashToken(token)`. `DELETE /share-links/:id` (editor da página) revoga e fecha as conexões abertas pelo link com 4403. `POST /share/:token/ticket` (pública) emite ticket com `sub: "share:<id>"` e o papel do link; link inexistente, expirado ou de página na lixeira → 404 "Link inválido ou expirado". Fora do documento: `GET /pages/:id/share-links` (editor, sem tokens) para achar o id a revogar; página na lixeira não abre por link; conexão aberta por link com validade cai com 4403 quando ele expira (`scheduleAt` em `shared-doc.ts`, que reagenda em etapas porque o `setTimeout` só aceita até ~24,8 dias).
- **WebSocket confere o acesso de novo ao conectar** (fora do documento): página apagada → 4404; depois o papel é lido do banco (membro: `currentMemberRole`; link: `shareLinks.currentRole`) e usado no lugar do papel do ticket; sem acesso → 4403. Assim um ticket de 60 s emitido antes de remover alguém, mudar o papel ou revogar um link não serve mais.
- **Collab**: WebSocket autenticado por ticket JWT de 60s na query string; updates de `viewer` são descartados no servidor; fragmento XML compartilhado `'document-store'`; uma única instância no MVP (documentos ficam em memória). Fora do documento: cada conexão guarda o `userId` (`sub` do ticket); remover um membro fecha os WebSockets dele nas páginas do workspace com **4403** (não reconectar) e trocar o papel fecha com **4401** (o front pede ticket novo, já com o papel novo), via `docManager.disconnectUser`. **Página arquivada é só leitura no collab**: o ticket sai como `viewer`, e o `SharedDoc` (`readOnly`, lido do banco ao carregar) descarta updates de todos; arquivar/restaurar chama `docManager.setReadOnly` com os ids afetados e fecha as conexões de quem edita com 4401. **Página apagada** (workspace excluído ou conta do dono excluída): `docManager.discardDeleted()` descarta o documento sem gravar e fecha as conexões com **4404**; ticket válido de página apagada também recebe 4404. Excluir a conta fecha as conexões da pessoa em todas as páginas com 4403. Em `collab.test.ts`, o `describe('restart')` fica por último porque `closeAll()` é global.
- **CI** (fora do documento): o workflow fica em `.github/workflows/ci.yml` **na raiz do repositório** (o GitHub só lê de lá), com `working-directory: collab-notes-app-backend` e `cache-dependency-path` apontando para o `package-lock.json` do backend. Só roda quando mudam `collab-notes-app-backend/**`, o `biome.json` da raiz ou o próprio workflow.
- **Deploy** em servidor contínuo com Dockerfile (Railway/Render/Fly.io), nunca serverless/Vercel.
- **Tokens** (decisão do projeto, não está no documento): token de acesso JWT de **15 minutos** + refresh token opaco de 30 dias na tabela `refresh_tokens` (só o hash, via `hashToken`). `POST /users/refresh` faz rotação (o token usado é revogado); reusar um token já revogado revoga todas as sessões do usuário. `POST /users/logout` revoga o refresh token. Trocar a senha revoga todos os refresh tokens na mesma transação. Linhas expiradas são apagadas ao subir e de hora em hora (`onReady` em `users.routes.ts`); revogadas ainda válidas ficam, pois servem para detectar reuso.
- **Logs**: `pino-pretty` (devDependency) só com `NODE_ENV=development`; produção loga JSON e testes não logam. Não usar `pino-pretty` em produção.
- **Versões fixas**: Drizzle 0.45.x (não 1.0 RC), Yjs 13.x (não 14 beta), PostgreSQL 18 (`postgres:18`, não Bitnami).
