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

Cada app tem as próprias dependências e roda no próprio terminal. Suba o back-end primeiro: sem a API, o front abre a landing e as telas de cadastro e login, mas ninguém consegue entrar.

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

Os testes do back-end precisam do Docker aberto. No Windows, rode os testes dos dois apps pelo PowerShell ou pelo CMD. No Git Bash, o Vitest falha antes de rodar qualquer teste: no back-end com "failed to find the runner", no front com "Cannot read properties of undefined (reading 'config')".

Às vezes o `next dev` fica com cache velho e não mostra o que você mudou. Pare e suba de novo.

## Como funcionam o login e o tempo real

Os dois mecanismos passam pelos dois apps, por isso estão explicados aqui. Os READMEs do [front](collab-notes-app-frontend/README.md) e do [back-end](collab-notes-app-backend/README.md) ficam com os detalhes de cada lado.

### Do cadastro à primeira tela

Quem cria conta (`/sign-up`) não passa pela tela de login: o front faz as duas coisas em sequência.

1. O formulário confere os campos no navegador, com os mesmos limites da API: nome de 2 a 120 caracteres, email válido e senha de 6 caracteres até 72 bytes (acentos e emojis ocupam mais de um).
2. O front chama `POST /users`. A API recusa com 409 se o email já existe; senão, grava o email em minúsculas e a senha com hash bcrypt.
3. Com a conta criada, o front chama `POST /users/login` com o mesmo email e senha, e segue o caminho do login abaixo a partir do passo 2.
4. Se esse login automático falhar (a rede caiu entre as duas chamadas, por exemplo), a conta já existe. Tentar o cadastro de novo daria "Email já cadastrado", então o front leva a pessoa para `/sign-in` com o email preenchido.

Quem já tem conta entra por `/sign-in`:

1. O front chama `POST /users/login`. Email ou senha errados dão 401, com a mesma mensagem para os dois casos, para não revelar se o email existe.
2. A API cria o token de acesso (JWT de 15 minutos) e um token de renovação aleatório (30 dias). Grava no banco só o hash da renovação, devolve os dois como cookies e responde `{ expiresAt }`.
3. O front guarda o `expiresAt` no `localStorage`. A partir daí, as rotas protegidas sabem que há sessão.
4. O front busca a lista de workspaces (`GET /workspaces`), que já fica no cache para a próxima tela.
5. Escolhe o destino: o último workspace aberto neste navegador; se ele não existir mais, o primeiro da lista; sem nenhum, a tela de boas-vindas (`/welcome`).

Na boas-vindas, a pessoa cria o primeiro workspace (`POST /workspaces`), vira owner dele e vai direto para lá.

Ao abrir um workspace, mais quatro coisas acontecem:

1. O id dele vira o "último workspace usado" no `localStorage`.
2. O front confere de quem são as cópias offline de páginas guardadas no navegador. Se forem de outra pessoa que usou o mesmo navegador, são apagadas antes de qualquer página abrir.
3. O front busca a árvore de páginas e, ao mesmo tempo, abre o canal de eventos do workspace, com um ticket próprio (veja [WebSockets](#websockets)).
4. Quando o canal conecta, a árvore, a lixeira e os membros são buscados de novo. Assim, o que alguém mudou antes de o canal ficar pronto também aparece.

### Login e sessão

A sessão é guardada em dois cookies `httpOnly`, gravados pela API no login:

| Cookie | O que é | Validade | Enviado para |
|---|---|---|---|
| `cn_access` | JWT de acesso | 15 minutos | toda a API |
| `cn_refresh` | Token opaco de renovação (o banco guarda só o hash) | 30 dias | só as rotas `/users` |

Os dois são `SameSite=Lax`, e em produção também `Secure`. Nenhum código JavaScript consegue ler esses cookies, nem o do próprio front. O navegador os envia sozinho em cada chamada, porque o cliente da API usa `credentials: 'include'`.

O corpo da resposta do login traz só `{ expiresAt }`, a hora em que o acesso vence. O front guarda essa hora no `localStorage` e a usa para duas coisas: saber se há sessão (é isso que as rotas protegidas consultam) e renovar o acesso 30 segundos antes de vencer, sem esperar um 401.

A renovação (`POST /users/refresh`) troca os dois tokens a cada uso, e o refresh antigo deixa de valer. Se um refresh já usado aparecer de novo, a API entende que ele foi copiado e derruba todas as sessões da pessoa. Por isso, abas do mesmo navegador renovam em fila (Web Locks API): a que chega depois vê que outra já renovou e não renova de novo.

Se uma chamada leva 401 mesmo assim, o front tenta uma renovação. Se ela falhar, a sessão acabou, e a pessoa vai para o login com o motivo na URL:

| Motivo | Aviso no login | Quando |
|---|---|---|
| `expired` | "Sua sessão expirou. Entre de novo." | O refresh venceu ou foi revogado |
| `pwchanged` | "Senha alterada. Entre de novo." | A senha foi trocada, aqui, em outra aba ou em outro dispositivo |
| `deleted` | "Sua conta foi excluída." | A conta foi excluída, aqui ou em outra aba |

Trocar a senha encerra todas as sessões na hora. A API revoga os refresh tokens, recusa qualquer token de acesso emitido antes da troca (compara a hora de emissão do token com `users.password_changed_at`) e fecha os WebSockets abertos da pessoa. O 401 da renovação traz `reason: "password_changed"`, para o outro dispositivo saber por que caiu.

Sair (`POST /users/logout`) revoga o refresh token, apaga os cookies, limpa o cache do front e apaga as cópias offline das páginas.

Um detalhe que costuma confundir: o servidor do Next não usa a sessão. Toda busca de dados acontece no navegador, e as rotas protegidas olham só o `localStorage`. Em produção, os cookies pertencem ao domínio da API (por exemplo `api.app.com`) e nem chegam ao front (`app.com`). Em desenvolvimento eles chegam, porque cookie não separa portas e `localhost:3000` e `localhost:3333` são o mesmo host para o navegador, mas o código do Next não os lê.

Front e API precisam estar no mesmo site, como `app.com` e `api.app.com`. Em sites diferentes, os cookies viram de terceiros e o navegador os bloqueia.

### WebSockets

Há dois canais em tempo real:

| Canal | Endereço | Para quê |
|---|---|---|
| Edição | `/collab/:pageId` | O conteúdo da página (Yjs), os cursores e quem está na página |
| Eventos | `/workspaces/:id/events` | Avisos de mudanças no workspace: páginas criadas, movidas, arquivadas ou restauradas, membros e nome do workspace |

O navegador não deixa mandar cabeçalhos ao abrir um WebSocket. Por isso, antes de conectar, o front pede um ticket pela API REST, que já está autenticada pelos cookies:

1. O front chama `POST /collab/ticket` com o `pageId`, ou `POST /workspaces/:id/events/ticket`.
2. A API confere o acesso e devolve um JWT de 60 segundos, com o papel da pessoa.
3. O front conecta em `/collab/:pageId?ticket=...` (ou no canal de eventos).
4. Ao conectar, o servidor confere tudo de novo no banco: se a página ainda existe, se a pessoa ainda é membro e qual o papel atual. Um ticket emitido antes de alguém ser removido não serve mais.

Cada conexão usa um ticket novo, inclusive as reconexões. Sem rede, o front espera entre 1 e 30 segundos, aumentando a cada tentativa, e tenta de novo assim que o navegador avisa que a conexão voltou.

Quem entra por link público usa o mesmo canal de edição. O ticket vem de `POST /share/:token/ticket`, que não exige login e devolve também o papel, o título e o ícone da página.

#### O canal de edição

O servidor mantém um documento Yjs em memória para cada página aberta. Cada edição recebida vira uma linha em `page_updates`. A cada 200 edições, e também quando o documento sai da memória, elas são compactadas num snapshot, que entra no histórico de versões. Se ninguém editou desde o último snapshot, nada é gravado: abrir uma página só para ler não cria versão. O documento sai da memória 30 segundos depois que a última pessoa deixa a página. Edições de leitores são descartadas no servidor, mesmo que alguém force o envio.

No navegador de quem tem conta, o documento também fica no IndexedDB. A pessoa continua escrevendo sem conexão, e o que ela escreveu é enviado quando a conexão volta. Quem entra por link público não guarda nada no navegador. Os cursores e a lista de quem está na página usam o awareness do Yjs, que não é gravado em lugar nenhum.

#### O canal de eventos

O servidor publica cada evento depois que a mudança foi gravada, com o estado final do item (a página inteira, o membro inteiro). O front escreve o evento direto no cache do TanStack Query, sem buscar de novo, e destaca por alguns segundos o que outra pessoa mudou.

Toda vez que o canal conecta, na primeira vez e a cada reconexão, o front busca de novo a árvore, a lixeira e os membros. Isso cobre o que mudou enquanto o canal não estava aberto, seja antes da primeira conexão, seja durante uma queda.

#### Quando o servidor fecha a conexão

| Código | Significado | O que o front faz |
|---|---|---|
| `4401` | O ticket não vale mais: papel mudou, página foi para a lixeira ou voltou dela, senha trocada | Pede ticket novo e reconecta. Se a sessão também acabou, o pedido do ticket leva 401 e a pessoa vai para o login |
| `4403` | Perdeu o acesso: removido do workspace, conta excluída, link revogado ou expirado | Não reconecta. Numa página aberta, ela trava com o aviso; fora dela, a tela do workspace mostra "não encontrado" |
| `4404` | A página ou o workspace foi apagado | O mesmo do `4403` |

Os documentos ficam na memória de um processo só, por isso a API roda numa instância única. Para ter várias, as instâncias precisariam trocar as edições entre si, por exemplo com o Hocuspocus e a extensão de Redis dele.

## Testes de ponta a ponta

Os testes em [`e2e/`](e2e/) usam o Playwright para abrir o app num navegador e conferir os fluxos com o front, a API e o banco de verdade. São 29 testes, um arquivo por assunto:

| Arquivo | O que confere |
|---|---|
| `auth` | Cadastro até o primeiro workspace, login com senha errada e certa, sair |
| `page`, `offline` | Texto salvo no servidor, "Salvando…", edição sem conexão que sincroniza na volta, aviso ao sair com edições pendentes |
| `collab`, `presence` | Duas pessoas na mesma página, cursores com nome, avatares de quem está na página e saída |
| `live` | Árvore, membros e o próprio papel mudando ao vivo pelo que outra pessoa fez |
| `tree`, `move` | Renomear, subpágina e ícone pela árvore; "Mover para…" com destinos proibidos; arrastar |
| `history` | Lista do histórico, prévia, restaurar como cópia, versão que sumiu |
| `share`, `public` | Links de leitor e editor, convidado com apelido, revogar, página na lixeira, link inválido |
| `members`, `settings` | Adicionar e remover membro, renomear e excluir workspace, editor sem configurações |
| `profile`, `password`, `theme` | Dados da conta, exclusão com novo owner, troca de senha derrubando outro dispositivo, tema |
| `trash`, `pickers` | Arquivar e restaurar; seletor e calendário pelo teclado |

```bash
cd e2e
npm install
npx playwright install chromium
npx playwright test          # ou: npm run test:ui, para ver passo a passo
```

Precisa só do Postgres do `docker compose` no ar. O próprio Playwright sobe o resto:

- a API na porta 3334, num banco só dos testes (`collab-notes-e2e`), recriado com as migrations a cada rodada;
- o front buildado na porta 3100, na pasta `.next-e2e`, sem mexer no `.next` normal.

O seu banco de dev e os servidores de 3000 e 3333 não são tocados. Cada teste cria as próprias contas pela API, então eles não dependem do seed e rodam em paralelo. Se já houver algo rodando em 3334 e 3100, ele é reaproveitado (mais rápido, mas o banco não é recriado). No Windows, rode pelo PowerShell ou pelo CMD.

## Capturas de tela para portfólio

O script em [`scripts/`](scripts/take-screenshots.js) abre as telas principais com o Playwright e salva as capturas em desktop e celular, no tema claro e no escuro. Para o celular, ele também monta composições com até três telas lado a lado. Ele precisa da API e do front rodando, com o seed aplicado:

```bash
cd scripts
npm install
npx playwright install chromium
npm run take                 # claro e escuro
THEMES=dark npm run take     # só um tema
```

As imagens vão para `scripts/portfolio-screenshots/<tema>/{desktop,mobile}/{public,user}/`, que fica fora do Git. Cada execução apaga antes todas as capturas dessa pasta, de todos os temas, inclusive quando só um tema é pedido. Para capturar a página pública, o script cria um link de leitor no "Planejamento Q1" e o revoga no fim. Para outros endereços, use `API_URL` e `FRONTEND_URL`.

## Lint e formatação

Os dois apps usam [Biome](https://biomejs.dev) no lugar de ESLint e Prettier. A configuração fica no [`biome.json`](biome.json) da raiz, e cada app herda dela. Mudou uma regra de estilo? Mude na raiz.

## CI

Cada app tem o seu workflow, e cada um só dispara quando muda algo na pasta dele, no `biome.json` da raiz ou no próprio workflow:

| Workflow | Roda |
|---|---|
| [`ci.yml`](.github/workflows/ci.yml) (nome "CI") | lint, typecheck e testes do back-end |
| [`frontend.yml`](.github/workflows/frontend.yml) (nome "Front-end") | lint, testes e build do front (o build confere os tipos) |
| [`e2e.yml`](.github/workflows/e2e.yml) (nome "E2E") | os testes de ponta a ponta, com um Postgres do próprio CI. Roda quando muda o front, o back-end ou a pasta `e2e/` |

Por causa desse filtro, um PR só de front não roda o check do back-end, e vice-versa. Se você marcar os checks como obrigatórios no GitHub, um PR que não mexe numa das pastas fica travado esperando um check que nunca vai rodar.

## Para quem usa agentes de IA

Cada app tem um `CLAUDE.md` com as regras do projeto, e o front tem também um `AGENTS.md`. Os agentes leem esses arquivos sozinhos.

As skills dos agentes (`.agents/skills` e `.claude/skills`) não vão para o Git. O back-end exige uma delas, a `supabase-postgres-best-practices`, antes de qualquer mudança no banco. Como instalar está no [README do back-end](collab-notes-app-backend/README.md#skill-para-agentes). O `skills-lock.json` de cada app registra a origem e a versão das skills usadas.
