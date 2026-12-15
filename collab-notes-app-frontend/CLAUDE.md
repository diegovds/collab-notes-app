# CLAUDE.md

Front-end do Collab Notes, um editor de documentos colaborativo em blocos: Next.js 16 + React 19 + Tailwind 4 + Biome. A interface é em **português do Brasil**.

@AGENTS.md

## Fonte da verdade do produto: `brief-claude-design.md`

**Antes de criar ou alterar qualquer tela, leia o [brief-claude-design.md](brief-claude-design.md).** Ele descreve:
- os conceitos e a matriz de permissões por papel (`viewer`, `editor`, `owner`);
- **cada tela (T1 a T17)**: objetivo, quem acessa, informações, ações, regras e estados;
- os estados de conexão e de perda de acesso (seção 3), os limites dos campos (seção 4) e o que **não** existe (seção 5).

Como usar o brief:
- Cada tela implementada precisa cobrir as **informações, ações, regras e estados** listados para ela.
- O brief diz **o que** cada tela faz, não **como** ela fica. O **como** está nas referências das telas (abaixo).
- Não invente funções da seção 5 (busca, comentários, esvaziar lixeira, convite por email…). Elas não existem no back-end.
- Se o brief e o back-end divergirem, ou se faltar algo no brief para implementar uma tela, avise e pergunte antes de seguir.

## Referências das telas: `design_handoff_collab_notes/`

**O visual de cada tela está em [design_handoff_collab_notes/](design_handoff_collab_notes/)**, o pacote de entrega do design. Leia antes de implementar ou alterar uma tela.

- **[README.md](design_handoff_collab_notes/README.md):** as especificações, como layout, medidas, cores, tipografia, componentes, interações e estados. Também traz o **índice de telas por id** (`1a`, `2b`, `3c`…), que liga cada id às telas T1–T17 do brief.
- **`screenshots/<id>.png`:** a imagem de cada tela e estado, para conferir o resultado.
- **`design/*.dc.html`:** protótipos em HTML (canvas com todas as telas, app desktop, telas fora do app e celular). Para ver, sirva a pasta por HTTP (`npx serve design_handoff_collab_notes/design`) e abra `Collab Notes.dc.html`. A classe JS no fim de cada arquivo mostra os estados de cada tela.

Como usar:
- **Alta fidelidade:** recrie cores, tipografia, espaçamentos, textos e estados como estão, nos padrões deste projeto (Next, Tailwind, componentes reaproveitados). Os protótipos são **referência, não código para copiar**.
- **Os blocos do editor não são redesenhados:** aplique só o tema do BlockNote (fontes, cores e rótulos dos cursores).
- **Só os blocos que o produto suporta** (brief: texto, títulos, listas, checklists, citações e código): o esquema fica em `src/components/editor/schema.ts` (`EDITOR_SCHEMA`), usado pelo editor e pela prévia de versão. Imagem, vídeo, áudio, arquivo, tabela, lista recolhível e divisor ficam fora (não há upload nem design para eles); títulos só de 1 a 3, sem a versão recolhível. Bloco novo só entra no esquema se o produto passar a suportá-lo.
- **Comportamento e regras vêm do brief; aparência vem do handoff.** Se os dois divergirem, por exemplo uma ação que o brief não prevê ou um texto diferente, avise e pergunte.
- **Exceção decidida com o usuário: a landing e a marca não seguem mais o handoff** (revisão unslop, para a landing não parecer template). A marca (`Brand`) é o cursor de presença (barra com etiqueta) e o nome, sem o monograma "CN". O hero não tem o rótulo em caixa alta: o título vai a 64px, peso 600 e sem ponto final, com "ao mesmo tempo" selecionado pela Marina e o cursor dela (`PresenceCursor large`). A imagem do editor entra na primeira tela. Os títulos da landing usam peso 600, sem caixa alta espaçada nas peças das funções. **No app também** (mesma revisão): rótulos e cabeçalhos ("Páginas", "Pessoa / Papel / Desde", o dia no Histórico, "Links ativos", "Você", os selos de papel) ficam em caixa normal e sans (12–12,5px, `fg3`), nunca em mono maiúsculo espaçado; títulos de tela, de modal e de página em peso 600 (`font-semibold`), não 700/650; o estado da conexão ("Sincronizado") em sans 13px. Mono só para dados (tamanhos, horários, links, código). **Login, cadastro e boas-vindas** (`AuthShell` com `visual`): a partir de 1024px a tela se divide, com o formulário à esquerda e um painel `--side` à direita, escondido dos leitores de tela; no celular, só o formulário. Login e cadastro mostram `PagePeek`, um trecho de página com dois cursores montado com as peças de presença, sem imagem. A boas-vindas tem o título "Seu primeiro workspace" (sem saudação) e mostra `WorkspacePreview`, a barra lateral do workspace que acompanha o nome digitado (`onNameChange` do `CreateWorkspaceForm`). **Início (T5):** listas com divisórias no lugar dos cartões. Primeiro vem "Alteradas recentemente", as 4 páginas mais recentes do workspace inteiro pelo `updatedAt`, só quando há mais de 4 páginas, com o pai ao lado ("em Roadmap 2027"). Depois vem "Páginas", as de primeiro nível na ordem da árvore, com "3 subpáginas" e a data. A data usa `changedLabel` ("há 2 h", "ontem", "há 3 dias", "5 dez"). As regras ficam em `features/workspaces/home-pages.ts`, com testes. O `updatedAt` só muda com o conteúdo quando o servidor grava uma versão (200 edições ou a última pessoa saindo da página), então "Alteradas recentemente" pode atrasar enquanto alguém edita. O resto segue o handoff.
- A pasta é material de referência: fica fora do lint (`biome.json`) e não deve ser importada pelo código.

## Padrões de código

- **Rotas em inglês:** as pastas de `src/app` e as URLs são em inglês, mesmo com a interface em português.
  - Exemplos: `/sign-up`, `/sign-in`, `/welcome`, `/workspaces/[workspaceId]`, `/workspaces/[workspaceId]/pages/[pageId]`, `/workspaces/[workspaceId]/trash`, `/workspaces/[workspaceId]/members`, `/workspaces/[workspaceId]/settings`, `/profile` e `/share/[token]`. O mapa completo, tela a tela, está no brief.
  - Parâmetros de query também em inglês (`?redirect=`, não `?redirecionar=`).
  - Só os **textos visíveis** (títulos, rótulos, mensagens) ficam em português.
- **Rotas por acesso (grupos do App Router, que não mudam a URL):**
  - `src/app/(guest)/`: só para quem **não** entrou (a landing `/`, `/sign-in` e `/sign-up`; a landing é só para visitantes, pelo handoff). O layout usa `GuestOnly`: com sessão, vai ao início do app (`workspaceHome`, o mesmo destino do login).
  - `src/app/(app)/`: exige sessão (`/welcome`, `/workspaces/...`, `/profile`). O layout usa `RequireSession`: sem sessão, vai a `/sign-in`.
  - Fora dos grupos: rotas abertas a todos, com ou sem sessão (o link público `/share/[token]`).
  - Toda rota nova entra num desses três lugares.
  - Os guards (`src/components/layout/route-guards.tsx`, lógica em `src/hooks/use-require-session.ts` e `use-guest-only.ts`) leem a marca de sessão do localStorage (`useHasSession`); o servidor do Next não vê a sessão. Eles **renderizam a tela enquanto não se sabe** (servidor e hidratação), para o Next ter a casca estática da navegação instantânea (`cacheComponents`); devolver `null` no servidor faz o Next acusar erro no console.
  - Reagem a login e logout em **outra aba** (evento `storage`). Na mesma aba não reagem: quem entra, sai ou perde a sessão já navega por conta própria, e o guard disputaria a navegação (por exemplo, tiraria o aviso de sessão expirada do `/sign-in?reason=expired`).
  - O guard só decide a navegação; quem protege os dados é o back-end (401/403).
- **Telas dentro de um workspace** (`src/app/(app)/workspaces/[workspaceId]/`):
  - O `layout.tsx` monta o `AppShell` (`src/components/layout/app-shell.tsx`) com a barra lateral (T4). No celular, ela vira a gaveta aberta pelo ☰ do `AreaHeader` (`useNavDrawer`). Telas de área (Início, Lixeira, Membros, Configurações) começam pelo `AreaHeader` ("Workspace / Área").
  - **Telas com URL e dados entram em `<ClientOnly fallback={...}>`** (`src/components/client-only.tsx`), não num Suspense solto. Cada tela tem um componente que lê a URL e os dados (ex.: `WorkspaceHome`) e um skeleton com as **mesmas partes** e dado nenhum (ex.: `WorkspaceHomeSkeleton`), que é o `fallback`. O `ClientOnly` faz duas coisas:
    - inclui o Suspense que `useParams`/`usePathname` exigem numa rota dinâmica com `cacheComponents` (ler a URL fora dele faz o Next acusar erro);
    - mostra o skeleton também durante a **hidratação**. Sem isso, uma parte que hidrata depois de outra encontra o cache do TanStack Query já preenchido pela vizinha e renderiza com dados, enquanto o HTML do servidor tinha o skeleton: erro de hidratação intermitente.
  - O skeleton **não** lê a URL: quem precisa dela recebe por prop do componente de dentro.
  - O workspace e o papel vêm de `useCurrentWorkspace` (a lista de workspaces; não há GET de um só), que também grava o último workspace usado. Workspace fora da lista: `notFound()`.
  - Caminhos das telas: `src/lib/routes.ts` (`workspacePath`, `pagePath`…); nenhum link monta a URL à mão.
  - **A página (T6, `features/pages`):** os metadados (título, ícone, lixeira) vêm de `GET /pages/:id`; o conteúdo só existe no Yjs. O editor (`src/components/editor/page-editor.tsx`, dividido com a página pública) carrega só no navegador (`next/dynamic` com `ssr: false`) e usa `withCollaboration` do `@blocknote/core/yjs` com o fragmento `document-store`.
    - **`useCollab`:** `y-websocket` em `/collab/:pageId` com ticket novo a cada conexão (sem rede, tenta de novo quando ela volta ou com espera crescente) e o documento também no IndexedDB (`y-indexeddb`, chave `collab-notes:page:<id>`), para a edição nunca travar e o que foi escrito sem rede sobreviver à aba fechada. Estados: `connecting`, `saving`, `synced`, `offline` (o navegador sem rede) e `reconnecting` (tem rede, a conexão caiu). **`saving` ("Salvando…") não está no handoff; foi pedido pelo usuário:** conectado, uma edição feita aqui mostra "Salvando…" até sair da fila do WebSocket (o servidor grava cada edição ao receber), com um mínimo de 0,8 s depois da última tecla para dar tempo de ler; o anel neutro é o mesmo de "Conectando…". Sem conexão, vale o estado da conexão (a edição fica pendente).
    - **Presença (passo 5):** cada editor anuncia no awareness do Yjs `{ id, name, hue, color }` (`src/components/editor/page-editor.tsx`); `usePresence` (`src/hooks`) lê os outros (sem a própria pessoa, uma vez por id mesmo com várias abas) para a pilha de avatares (`PeopleOnPage`, 28px no topo, 24px na faixa do celular, 0,4 sem conexão: a lista fica congelada enquanto desconectado, porque o y-websocket apaga o awareness). O cursor é o do handoff, desenhado por `renderCursor` (classes `cn-cursor*` em `page-editor.css`).
    - **Cores de presença por tema:** `presenceColor(hue)` = `oklch(var(--presence-l) var(--presence-c) <matiz>)`, com as variáveis do tema em `globals.css`; nada de cor fixa. A seleção alheia vem do y-prosemirror como `background-color: ${color}70`: o `color` enviado é um `color-mix(...)` a 24% que fecha a declaração (o "70" cai numa variável sem uso). Mudanças no awareness só do próprio cliente são ignoradas pelo `usePresence` (o editor anuncia o usuário durante o render; atualizar estado ali dá erro do React).
    - **Sair apaga os documentos offline** (`clearOfflinePages` em `useSignOut`), para o conteúdo não ficar num computador compartilhado. Página com edição feita sem estar sincronizada fica marcada como pendente (`lib/offline-pages.ts`, a marca sai ao sincronizar); com alguma pendente, o Sair (`useSignOutFlow` + `SignOutDialog`) avisa antes que elas serão perdidas. Todo botão Sair usa esse fluxo.
    - **Os dados offline têm dono** (`claimOfflinePages`): a sessão que vence sozinha não apaga nada (a mesma pessoa volta e sincroniza), mas se **outra pessoa** entrar no mesmo navegador, tudo da anterior é apagado antes, inclusive as pendências: o conteúdo não fica para ela, e o texto pendente de uma nunca é enviado na sessão da outra. A conferência acontece antes de abrir qualquer documento offline (`useCollab`) e na entrada do app (`useClaimOfflinePages`, na barra lateral e na boas-vindas). O aviso do Sair considera só as pendências de quem sai.
    - **Fechamentos:** 4401 busca de novo a página e o papel (o modo leitura acompanha) e reconecta; 4403 e 4404 travam a página (`lock`: cartão "Edição interrompida", conteúdo a 0,28 e `inert`; o Voltar descarta a lista de workspaces em cache e vai a `/`).
    - **O leitor não recebe 4401 ao arquivar ou restaurar** (o back-end só derruba quem edita): a faixa dele muda pelo canal de eventos do workspace (`pages.archived`/`pages.restored` buscam de novo o `GET /pages/:id`).
    - A página só decide editor, faixa e modo leitura **com o papel conhecido** (`workspace` carregado); antes, `canEdit` é `false` e a faixa de leitor piscaria para quem edita.
    - O tema do editor fica em `page-editor.css`, **fora de `@layer`**: o CSS do BlockNote/Mantine também fica fora, e CSS fora de camada vence as classes do Tailwind (que ficam em `@layer utilities`). Classes do Tailwind não sobrescrevem o BlockNote.
    - Versões fixas (`-E`) para BlockNote, Mantine, `yjs` (a mesma do back-end), `y-websocket`, `y-prosemirror`, `y-protocols` e `y-indexeddb`: o BlockNote é 0.x. Deve haver **uma cópia só** de `yjs` (`npm ls yjs`).
  - **Conta na barra lateral (decidido):** o rodapé (avatar, nome e email) abre um menu com Perfil e Sair, igual no desktop e no celular (`AccountMenu`). O handoff não mostra isso (no celular só há um link "Perfil"); foi escolhido para Sair ficar a um clique de qualquer tela. A T16 mantém o Sair dela também.
  - **Ações de uma página na árvore** (o "⋯", handoff 2b): `ActionMenu` (`src/components/ui/action-menu.tsx`, com `useAnchoredMenu`), um popover de 220px no desktop e uma folha embaixo no celular, num portal. Serve também para o "⋯" da página na T6. Renomear é na própria linha (Enter ou sair do campo salva, Esc cancela, vazio vira "Sem título"); o ícone se escolhe numa grade de emojis com o campo "Outro emoji" (um emoji só, contado por grafema). As duas formas foram decididas com o usuário: o handoff não as desenha. Criar pela árvore já abre o título da página nova para renomear.
  - **Membros (T14, `features/members`):** as regras de cada linha (papel editável, travado ou só texto; Remover ou Sair do workspace, com o motivo quando desabilitado) ficam numa função pura, `memberRowRules` (`member-rules.ts`). O papel se escolhe no `Select` do app com a cara do handoff (`RoleSelect`). Mudar papel é otimista; mudar o **próprio** papel busca de novo a lista de workspaces (o papel vem dela). **Sair do workspace** navega antes de mexer no cache: a lista de workspaces só é marcada como velha (`refetchType: 'none'`), porque tirar o workspace dela com a tela ainda aberta faria a barra lateral cair no "não encontrado". O destino é o de `workspaceHome` (outro workspace ou a boas-vindas). A etiqueta ao vivo ("Marina adicionou agora" / "mudou o papel agora") vem do canal de eventos (abaixo). Decidido com o usuário: no celular, "desde mar 2025" fica embaixo do email (o handoff 6n não tem a coluna, o brief pede a data), e adicionar, remover e sair mostram um toast (o handoff não desenha).
  - **Histórico de versões (T10, em `features/pages`: é um painel da página):** `useVersionHistory` guarda o painel aberto e a versão em prévia. A lista vem de 20 em 20 (`useInfiniteQuery`, só com o painel aberto). A **prévia é a única busca com AbortSignal** (`queryFn: ({ signal }) => getPagesIdSnapshotsSnapshotId(…, { signal })`; o Orval o desliga no resto): trocar de versão rápido cancela o download da anterior, que traz o estado inteiro. A prévia (`VersionPreview`) converte o estado do Yjs em blocos (`yDocToBlocks`) num BlockNote só de leitura, sem conexão, com a `key` da versão. Versão que sumiu (404 na prévia ou ao restaurar): toast "Esta versão não está mais disponível…", a lista é buscada de novo e a prévia sai. Restaurar como cópia (editor e owner, também com a página na lixeira) usa o `ConfirmDialog` em `tone="primary"` e diz onde a cópia nasce (sob o pai, ou na raiz se o pai está na lixeira); o toast tem "Abrir cópia". Desktop: painel de 360px à direita e o conteúdo ganha `md:mr-90`; celular: tela cheia pelo "⋯" ("Histórico de versões") e escolher uma versão fecha a lista e mostra a prévia na página (o handoff 6j só desenha a lista). **Fora do handoff (decidido com o usuário):** cada dia tem mais espaço acima (20px no desktop, 24px no celular) do que até as versões dele (4px), o horário usa `tabular-nums`, e cada linha mostra quanto o texto mudou em relação à versão anterior no tempo ("+85 caracteres", "−12 caracteres", `versionTextChange` em `version-format.ts`, com testes), a partir do `characters` da API. A mais antiga de todas (sem "Carregar mais") mostra o total; não mostra nada quando o texto não mudou (só formatação, por exemplo) ou quando falta a contagem (versões de antes de o back-end contar). O `title` traz o total. O tamanho continua, porque o brief o pede, mas é o do estado do Yjs e não acompanha o texto.
  - **Compartilhar (T11, em `features/pages`):** `ShareDialog` só existe aberto (fechar descarta o link recém-criado, que é o único momento em que o token existe no front; ele não é guardado em lugar nenhum). `useShareLinks`: a lista é buscada de novo a cada abertura (`staleTime: 0`: outra pessoa pode ter criado ou revogado) e **os vencidos saem** (a API os devolve; a tela é "Links ativos"); o formulário (RHF + `shareLinkSchema`) tem papel e validade em controles segmentados e a data no `DateTimePicker` (mesmo valor de um `datetime-local`, "2026-12-20T18:00"; "A data de expiração precisa estar no futuro"); revogar troca o conteúdo da mesma janela pela confirmação (3k). "Expira em 2 dias" usa `timeFromNow` (sempre com número), não `timeAgo` ("depois de amanhã"). O link é `<origem>/share/<token>`. Celular: tela cheia pelo "⋯" (6i).
  - **Foco ao abrir um `Modal`:** se o navegador focou um link ou botão, o foco vai para a própria janela (`tabIndex={-1}`), para o anel não aparecer sem teclado; num campo, fica no campo.
  - **Página pública (T12, `src/app/share/[token]`, área `features/share`) e link inválido (T13):** fora dos grupos de rota (abre com ou sem sessão). `useSharedPage` troca o token por título, ícone e papel (`POST /share/:token/ticket`); 404 = T13 (`InvalidLink`, com `SystemScreen`: uma mensagem só, sem o motivo). `useSharedCollab` é o `useCollab` de quem não tem conta: ticket novo do token a cada conexão, **sem IndexedDB** (nada do convidado fica no navegador), 4403 = "Este link não está mais ativo" (o conteúdo que já chegou fica, só para ler) e 4404 = "Esta página foi excluída". Título e ícone fixos (o editor por link edita só o conteúdo). **Convidado:** id por aba (`sessionStorage`), apelido lembrado (`localStorage`, até 40 caracteres: o brief não limita) e o nome no awareness já com a etiqueta ("Ana · Convidado", ou só "Convidado"); `initials` ignora o "· Convidado". O que as duas áreas dividem subiu para `src`: o editor (`components/editor`), `usePresence`, `PeopleOnPage`, `ConnectionStatus` (`dotOnlyOnPhone` no topo apertado da 6m) e `lib/collab.ts` (sessão, estados, endereço). **O BlockNote guarda o elemento de cada cursor e não o refaz:** o editor registra os cursores pelo id da pessoa e repinta nome e cor quando o awareness muda (apelido novo); o próprio usuário é reanunciado com `updateUser` do `YCursorExtension`.
  - **Configurações do workspace (T15, `features/workspaces`):** só owner; outro papel pelo endereço direto cai no `notFound()`. Renomear (`useRenameWorkspaceForm`, mesmo schema da criação; o campo acompanha renomeações de fora se não estiver sendo editado). Excluir (`useDeleteWorkspace`): a `ConfirmDialog` (`width={440}`, `confirmDisabled`) só libera com o nome exato digitado; depois vai para outro workspace ou para a boas-vindas. **Sair ou excluir marcam o workspace como "saindo" (`lib/leaving-workspace.ts`)**: o servidor fecha o canal de eventos antes da resposta, e o `useWorkspaceEvents` não deve buscar a lista de novo (cairia no "não encontrado" antes da navegação).
  - **Perfil (T16, `features/profile`, `/profile` e `/profile/delete`):** fora de `/workspaces/:id`, mas com a barra lateral do último workspace usado (`AccountSidebar` põe o id no `WorkspaceIdContext`, que o `useWorkspaceId` usa quando a URL não tem). Dados da conta e senha com os campos de `lib/account-fields.ts` (os mesmos do cadastro). Senha atual errada: o 401 não derruba a sessão (o mutator renova, repete, e o 401 de novo chega ao campo). Trocar a senha confirma antes e vai para `/sign-in?reason=pwchanged` (os documentos offline ficam: é a mesma pessoa). **Encerrar a sessão de propósito** (Sair, trocar a senha, excluir a conta) passa por `useEndSession`, que marca `sessionEndedOnPurpose()` no mutator: buscas da tela que está saindo, sem sessão ou com 401, não redirecionam por cima do destino (que pode ter um aviso, como `?reason=deleted`); a marca some quando há sessão de novo. Excluir a conta (`useDeleteAccount`): o back-end dá "excluído junto" e "escolha quem vira owner" (`/users/deletion-check`, sempre buscado de novo); "você só sai", o papel de cada candidato, quantos membros e quem mais é owner vêm da lista de workspaces e dos membros de cada um. Erro de concorrência (409/400): a mensagem do back-end numa faixa, a checagem buscada de novo, escolhas que deixaram de valer limpas, e o que mudou ganha "Atualizado". EXCLUIR libera o botão (sem senha, como pede o brief).
  - **Eventos ao vivo (passo 9):** `useWorkspaceEvents` (`src/hooks`, montado na barra lateral) abre `/workspaces/:id/events` com ticket novo a cada conexão (espera crescente sem rede; 4401 pede outro ticket; 4403/4404 param) e põe cada evento direto no cache (`setQueryData`): árvore, lixeira, membros, papel da própria pessoa e nome do workspace. Ao (re)conectar, busca de novo árvore, lixeira e membros (o que mudou com o canal fechado não se perde). Removido do workspace fora de uma página: a lista de workspaces é buscada de novo e a tela cai no "não encontrado"; numa página, quem avisa é o collab (cartão). **Listas em cache usam `upsert` (`lib/upsert.ts`), nunca `[...lista, item]`:** o evento da própria ação pode chegar antes da resposta da API. **Quem mudou:** o que outra pessoa fez fica destacado por 8 s (`markLiveChange`/`useLiveChange`, `src/hooks/use-live-changes.ts`): na árvore, fundo a 14% da cor dela, a etiqueta com o primeiro nome e o title "Criada/Alterada/Restaurada por … agora" (2e); em Membros, 8% e "Marina adicionou agora" (3l). O que a própria pessoa faz não se destaca.
  - **Mover (passo 8):** `src/hooks/use-move-page.ts` concentra a regra: `position` é um double, então entrar no fim de um destino é "a última + 1" (`endPosition`) e soltar entre duas irmãs é o meio delas (`besidePosition`), sem renumerar ninguém; `invalidTargets` (a própria página e as subpáginas) deixa os destinos inválidos marcados **antes** de tentar. A mudança é otimista (`useMovePage`), e a árvore ordena as irmãs por `position` (`usePageTree`), para a página aparecer no lugar novo na hora. "Mover para…" (`useMovePageDialog` + `MovePageDialog`, no "⋯" da árvore e da página, editor e owner) mostra a árvore inteira com a raiz primeiro; no celular, o `Modal` abre em tela cheia (`fullScreenOnMobile`, cabeçalho próprio pelo `header`). Arrastar (`useTreeDrag`, só com mouse: `pointer: fine`) usa o drag and drop nativo do HTML: meio da linha = dentro; borda de cima ou de baixo = irmã antes ou depois; segurar em cima de uma página fechada a abre. Se a página aberta mudar de lugar, os ancestrais novos se abrem (`useTreeExpansion`).
  - **Arquivar e Lixeira (passo 7):** `useArchivePage` (`src/hooks`, usado pela árvore e pelo "⋯" da página) abre a confirmação (`ArchivePageDialog`, com quantas e quais subpáginas vão junto), tira a subárvore da árvore na hora, sai da página aberta se ela foi junto (para o pai ou o Início) e mostra o toast com **Desfazer** (8 s, pausa com o mouse em cima). Restaurar é um hook só (`useRestorePage`, em `src/hooks`) para a faixa da página, a Lixeira e o Desfazer; depois de arquivar ou restaurar, `refreshPages` busca de novo a árvore, a lixeira e os `GET /pages/:id`. A Lixeira (`features/trash`) agrupa a lista plana de arquivadas em itens (`groupTrash`): subpágina com o mesmo `archivedAt` do pai vai em "Arquivadas junto"; com o pai na lixeira por outro arquivamento, o item avisa antes que volta para a raiz. O leitor vê a lista, abre as páginas e tem o Restaurar desabilitado com a faixa do motivo (2l).
  - Peças gerais: `Modal` (`<dialog>` nativo), `ConfirmDialog` (a confirmação destrutiva de 420px: remover membro, sair do workspace, sair com edições pendentes, e depois arquivar, revogar link, excluir), `Popover` (menus, fechados por `useDismiss`), **`Select` e `DateTimePicker`** (`components/ui`; **nada de `<select>` nem `<input type="date|time|datetime-local">` nativos**: a lista e o calendário são do app, sobre o `FloatingPanel`, que usa a API `popover` do navegador para ficar acima de um `<dialog>` sem ser cortado, vira folha no rodapé no celular e trata o Esc ele mesmo, para não fechar o modal em volta; o valor fica em `data-value` no campo; com RHF, ligue por `useWatch` + `setValue`, porque não há `register`), `toast` (`src/hooks/use-toast.ts`, aviso depois das ações; aceita uma `action` sublinhada, como Desfazer e Abrir) e `RoleLabel` (o selo de papel).
  - **Altura de linha:** o protótipo do handoff usa `line-height: normal`. O `AppShell` herda `leading-[normal]`, e quem usa `text-sm`/`text-lg` (que trazem altura própria) escreve `text-sm/[normal]` onde a medida importa.
- **Organização das pastas:** cada área (auth, workspaces, pages, members, trash, history, share, profile…) tem as próprias pastas de componentes e hooks. Só o que é de uso geral fica fora delas.

  ```
  src/
  ├── app/                    rotas (só montam a tela com componentes da área)
  ├── components/             uso geral, em mais de uma área
  │   ├── ui/                 Button, TextField, PasswordField, Banner…
  │   └── layout/             molduras (AuthShell, usado por T1, T2, T3, T13 e T17)
  ├── hooks/                  hooks de uso geral (sessão, WebSocket, papel…)
  ├── features/<área>/
  │   ├── components/         componentes só desta área (ex.: sign-up-form.tsx)
  │   ├── hooks/              hooks só desta área (ex.: use-sign-up.ts, use-sign-up-form.ts)
  │   └── schemas.ts          schemas Zod dos formulários da área
  ├── api/                    mutator (http.ts) e código gerado pelo Orval
  └── lib/                    utilitários sem React (ex.: session.ts)
  ```

  - **Começa na área.** Um componente ou hook nasce dentro da área que o usa. Só sobe para `src/components/` ou `src/hooks/` quando uma **segunda área** precisar dele; aí é movido, não copiado.
  - **Uma área não importa de outra.** Se `features/members` precisar de algo de `features/workspaces`, esse algo é de uso geral e sobe.
- **Hooks:** a lógica sai dos componentes e vai para hooks; o componente cuida só de exibir e repassar eventos.
  - **O que vira hook:** busca e mutação de dados (embrulhando os hooks gerados pelo Orval), formulários (`useForm` + schema), sessão e tokens, conexões WebSocket (collab e eventos do workspace), permissões do papel atual, e qualquer estado ou efeito usado em mais de um lugar.
  - **Nome e arquivo:** `useAlgumaCoisa`, em `use-alguma-coisa.ts`, dentro de `src/features/<área>/hooks/` ou, se for de uso geral, em `src/hooks/` (ver "Organização das pastas").
  - **Uma responsabilidade por hook.** Um hook pode compor outros (por exemplo, `useSignUp` chama a mutação gerada e depois guarda os tokens).
  - **Regras dos hooks do React:** só no topo de componentes e de outros hooks, e com as dependências completas nos `useEffect`, `useMemo` e `useCallback`. O Biome cobra as duas coisas (`useHookAtTopLevel`, `useExhaustiveDependencies`).
  - **Efeitos só para sincronizar com o mundo de fora** (WebSocket, timers, APIs do navegador). Dado derivado se calcula durante o render; dado do servidor vem do TanStack Query, não de `useEffect` com `fetch`.
- **Páginas componentizadas:** cada página (rota) monta componentes, sem concentrar toda a interface num arquivo só. Partes com responsabilidade própria (árvore de páginas, item da árvore, presença, indicador de conexão, formulários, listas, diálogos de confirmação…) viram componentes.
- **Reaproveitar componentes:** antes de criar um componente, procure se já existe um que sirva ou que possa ser generalizado. Exemplos:
  - o mesmo diálogo de confirmação destrutiva para arquivar, remover membro, revogar link, excluir workspace e excluir conta;
  - o mesmo selo de papel em todas as telas.
  - Não duplique variações de um mesmo componente.
- **Skeletons:** onde houver carregamento visível (árvore, página, listas, histórico, membros…), use um skeleton com **as mesmas dimensões do conteúdo que vai aparecer**: mesma altura de linha, mesmo número aproximado de itens, mesmos espaçamentos. Assim nada pula quando o dado chega. Não use skeleton onde a espera é imperceptível nem para ações rápidas; para essas, basta um estado de carregamento no botão.
- **Acesso ao back-end gerado pelo Orval:** as funções de acesso à API, os hooks do TanStack Query, os tipos e os schemas Zod **não são escritos à mão**. O Orval os gera a partir do OpenAPI do back-end:
  - **Entrada:** o JSON do Swagger, em `http://localhost:3333/docs/json` com o back-end rodando.
  - **Saída:**
    - o cliente `react-query`, com hooks como `useGetWorkspaces` e `usePostWorkspacesWorkspaceIdPages`, separados por tag (`Users`, `Workspaces`, `Members`, `Pages`, `Snapshots`, `Share links`, `Collab`, `Events`);
    - o cliente `zod`, com os schemas dos corpos e das respostas.
  - **Arquivos gerados** ficam numa pasta própria (por exemplo, `src/api/generated/`). **Nunca são editados à mão**: quando o back-end mudar, gere de novo. O comando é um script do `package.json`, por exemplo `npm run api:generate`.
  - **Um único mutator** (função de requisição customizada do Orval) concentra:
    - a URL base;
    - o envio dos cookies de sessão (`credentials: 'include'`); nenhum token passa pelo código, nem no header `Authorization`;
    - a renovação do acesso **antes** de vencer e, numa resposta 401, uma tentativa de `POST /users/refresh` (**uma vez só, mesmo com várias requisições falhando juntas**, e em fila entre abas), que repete a requisição; se a renovação falhar, vai para o login;
    - a leitura de `{ message }` nos erros.
  - **O que fica de fora:** o OpenAPI não descreve os **WebSockets**, que ficam ocultos no Swagger. A conexão (`y-websocket` e o canal de eventos) é escrita à mão, mas os tickets usam os hooks gerados.
- **TanStack Query** para todo dado que vem do back-end (busca, cache, recarga e mutações):
  - use os **hooks gerados pelo Orval**; nada de `fetch` solto em `useEffect` para dados da API;
  - as chaves de query são organizadas por recurso (workspaces, páginas, membros, versões, links);
  - **os eventos do WebSocket do workspace atualizam o cache do TanStack Query** (`setQueryData`), em vez de forçar uma busca nova;
  - depois de uma mutação, atualize ou invalide as queries afetadas;
  - **erros (T17):** uma busca que falha por erro do servidor (5xx) ou sem conexão, depois das retentativas, vai para "Algo deu errado" (`app/error.tsx`, via `throwOnError` em `providers.tsx`); o "Tentar de novo" limpa o erro das buscas e renderiza a tela de novo. Os 4xx ficam com cada tela (ex.: recurso que não existe → `notFound()`, que mostra `app/not-found.tsx`). Mutações não vão para essa tela: o erro vira `toast` ou mensagem no formulário. As duas telas usam `SystemScreen` (`src/components/layout/`), que a T13 também usa.
- **Formulários com React Hook Form + Zod**, ligados pelo `zodResolver` do `@hookform/resolvers`:
  - **Schema:** os **limites vêm do Zod gerado pelo Orval**, pelas constantes (`postUsersBodyNameMax`, `postUsersBodyPasswordMin`…) ou pelo próprio schema gerado. As **mensagens** são as do handoff, e regras que o Swagger não transmite, como os 72 bytes da senha, entram via `.refine()`. Os números nunca são reescritos à mão. Os schemas ficam em `src/features/<área>/schemas.ts` (exemplo: `features/auth/schemas.ts`).
  - **O React Hook Form administra todo o estado do formulário. Não use `useState` para nada que ele já guarda:**

    | Estado | No React Hook Form |
    |---|---|
    | valores dos campos | `register` (e `watch` quando a tela precisa reagir a um valor) |
    | erros de validação | `formState.errors.<campo>`, pelo `zodResolver` |
    | erro da API ligado a um campo | `setError('<campo>', { type, message }, { shouldFocus: true })` (ex.: "Email já cadastrado" com `type: 'conflict'`) |
    | erro da API que não é de um campo | `setError('root.server', { message })`, lido em `errors.root?.server?.message`; some sozinho no próximo envio |
    | enviando | `formState.isSubmitting`: o `handleSubmit` **aguarda** a mutação (`await mutation.mutateAsync(...)`, não `mutate`) |
    | enviado, navegando | `formState.isSubmitSuccessful` (o formulário continua travado até a página mudar) |

  - `useState` fica só para estado de **exibição** que não é dado do formulário, como mostrar ou ocultar a senha (`PasswordField`).
  - **Validação:** `mode: 'onSubmit'`. Os erros aparecem ao enviar; depois, cada campo se corrige enquanto a pessoa digita (o `reValidateMode` padrão).
  - **Onde fica:** a lógica do formulário (`useForm`, envio, tratamento de erro, navegação) mora num hook `use<Algo>Form` em `src/features/<área>/hooks/`, e o componente (em `src/features/<área>/components/`) só exibe. Exemplo: `useSignUpForm` + `SignUpForm`.
  - **Durante o envio:** os campos ficam `readOnly`, não `disabled`. Um campo desabilitado não recebe o foco do `setError(..., { shouldFocus: true })` quando a API recusa.

## Lint e formatação (Biome)

O `biome.json` reproduz o preset de Next.js do [`@rocketseat/eslint-config`](https://github.com/rocketseat/eslint-config-rocketseat).

- **Formatação:** aspas simples (duplas no JSX), sem ponto e vírgula, vírgula final em tudo, parênteses sempre nas arrow functions, 80 colunas, indentação de 2 espaços e fim de linha `auto`.
- **Regras:**
  - as recomendadas, mais os domínios `next` e `react`;
  - `useSelfClosingElements`, `useExhaustiveDependencies`, `useHookAtTopLevel` e `noUnknownAttribute` como erro;
  - as seis regras de ARIA e `alt` do jsx-a11y como aviso;
  - **`useTailwindSortedClasses`** como erro, com `fix: "safe"`. Ela ordena as classes do Tailwind na ordem oficial, em `className` e dentro de `cn()` e `clsx()`, ao salvar no VS Code e no `npm run format`. A correção dela vem marcada como *unsafe*; o `fix: "safe"` é o que deixa o Biome aplicá-la sozinho. Não use Prettier para isso. A regra está no grupo `nursery` (experimental) e pode mudar de nome ao atualizar o Biome.
- **Configuração aninhada:** o arquivo tem `root: false` e `extends: "//"`, então herda o `biome.json` da raiz do repositório. Mude aqui só o que é do front.
- **Versão:** o Biome fica **fixo na mesma versão do back-end** (2.6.8). O VS Code usa o binário do back-end (`.vscode/settings.json` na raiz); com versões diferentes, o editor e o `npm run lint` dariam resultados diferentes. Atualize os dois juntos.

## Back-end

Fica em [../collab-notes-app-backend](../collab-notes-app-backend). As regras e decisões estão no [CLAUDE.md](../collab-notes-app-backend/CLAUDE.md) dele, e a API está documentada no Swagger, em `/docs` com o back-end rodando. Pontos que afetam o front:

- **Autenticação:**
  - **os tokens são cookies `httpOnly` gravados pelo back-end:** `cn_access` (15 min) e `cn_refresh` (30 dias). O front **nunca lê, guarda nem envia token à mão**: o mutator usa `credentials: 'include'`, e o navegador manda os cookies;
  - login e refresh respondem só `{ expiresAt }`, a validade do acesso. O front guarda essa validade (`src/lib/session.ts`) para saber se há sessão e para renovar **antes** de vencer, sem gerar 401;
  - `POST /users/refresh` faz rotação: cada uso grava um par novo, e o antigo deixa de valer (reusar um antigo derruba todas as sessões);
  - trocar a senha, sair e excluir a conta apagam os cookies.
- **WebSockets:** o navegador não manda `Authorization` no WebSocket, então os dois canais usam um **ticket de 60 s** na query string. Peça um ticket novo a cada reconexão.
  - **Conteúdo da página:** `POST /collab/ticket` → `/collab/:pageId?ticket=`.
    - Yjs + `y-websocket`, com o fragmento XML `'document-store'` passado ao BlockNote.
    - Use o `y-indexeddb` para que edições feitas offline sobrevivam ao fechamento da aba.
  - **Eventos do workspace:** `POST /workspaces/:workspaceId/events/ticket` → `/workspaces/:workspaceId/events?ticket=`.
    - Mudanças na árvore, nos membros e no nome do workspace.
    - A árvore e o canal começam juntos. **Toda vez que o canal conecta (na primeira vez e a cada reconexão), árvore, lixeira e membros são buscados de novo** (`resync` em `useWorkspaceEvents`). É isso que cumpre a regra do back-end de "abrir o canal antes de buscar a árvore": nada que mudou antes de o canal ficar pronto se perde. Os eventos trazem o estado final, então um evento repetido não causa problema.
- **Códigos de fechamento dos WebSockets:**

| Código | Significado | O que o front faz |
|---|---|---|
| `4401` | Ticket inválido, papel mudou ou página arquivada/restaurada | Pede ticket novo e reconecta |
| `4403` | Perdeu o acesso (removido, conta excluída, link revogado ou expirado, página do link foi para a lixeira) | Não reconecta |
| `4404` | Página ou workspace apagado | Não reconecta |

- **Links públicos:** `POST /share/:token/ticket` devolve o ticket, o papel, o título e o ícone. O token só aparece uma vez, na criação do link.
- **Erros:** a API responde `{ message }` em português. Use essas mensagens.
  - "Não encontrado" (404) também significa "sem acesso".

## Comandos

```bash
npm run dev      # servidor de desenvolvimento
npm run build    # build de produção
npm run lint     # Biome: lint, formato e ordem das classes do Tailwind
npm run format   # biome check --write: formata, aplica as correções seguras, ordena imports e classes
npm test         # Vitest: testes de unidade da lógica pura (rode pelo PowerShell; no Git Bash o Vitest falha)
npm run api:generate  # Orval: regera src/api/generated a partir do Swagger (back-end rodando)
```

## Onde fica a configuração

| Arquivo | Papel |
|---|---|
| `orval.config.ts` | Gera `src/api/generated/endpoints` (hooks do TanStack Query), `model` (tipos) e `zod` (schemas). Entrada: `ORVAL_INPUT` ou `http://localhost:3333/docs/json`. |
| `src/api/http.ts` | Mutator único: URL base e `credentials: 'include'` (o navegador envia os cookies de sessão). Renova **antes** de o acesso vencer: uma vez por aba, e em fila entre abas pela Web Locks API (quem chega depois e vê que outra aba já renovou não renova de novo, porque reusar um refresh token derruba todas as sessões). Erros viram `ApiError`, com a `message` da API. `setOnSessionLost` define o que fazer sem sessão (`missing`), com a sessão vencida (`expired`) ou com a senha trocada em outro dispositivo (`pwchanged`, quando o 401 do refresh traz `reason: "password_changed"`); o login mostra o aviso de cada um (`/sign-in?reason=...`, montado por `signInPath` de `lib/routes.ts`). **Outras abas do mesmo navegador:** `useEndSession({ reason })` grava o motivo (`pwchanged` ou `deleted`) com `clearSession(reason)` antes de apagar a marca de sessão; por 30 s, o `useRequireSession` (evento `storage`) e o `loseSession` (401 sem cookie) das outras abas usam esse motivo, para todas mostrarem o mesmo aviso. Entrar de novo apaga o motivo. Rotas públicas (cadastro, login, refresh, logout, link público) ficam de fora. |
| `src/lib/theme.ts` | **Tema** (fora do handoff, que só define os dois): Sistema (padrão, nada gravado), Claro ou Escuro em `collab-notes:theme` no `localStorage`. O tema resolvido vai para `<html data-theme="light|dark">`, que troca os tokens do `globals.css` (nunca use `@media (prefers-color-scheme)` para cor: ela não vê a escolha). O `THEME_SCRIPT` roda no `<head>` do `app/layout.tsx` antes da primeira pintura (por isso o `suppressHydrationWarning` no `<html>`) e acompanha o sistema e outras abas; mudou o `applyTheme`, mude o script. `dark:` do Tailwind segue `data-theme` (`@custom-variant`). Escolha em `ThemeSelect` (cartão Aparência do Perfil), lida com `useTheme`. O BlockNote escolhe o esquema dos menus pelo sistema: use `ThemedBlockNoteView` (`components/editor/page-editor.tsx`), que passa o tema pelo `BlockNoteContext`. Imagens por tema (landing): uma `<picture>` por tema com `dark:hidden`/`hidden dark:block` e `loading: 'lazy'` (a escondida não é baixada). |
| `src/lib/session.ts` | Só a validade do acesso (`collab-notes:session-expires-at` no `localStorage`). Nunca guarda token. |
| `src/app/providers.tsx` | `QueryClientProvider`: `staleTime` de 30 s, sem retentativa em erros 4xx, Devtools só em desenvolvimento. |
| `.env.local` / `.env.example` | `NEXT_PUBLIC_API_URL`. É embutida no build, então precisa existir antes do `next build`. |

- **O código gerado é versionado.** Assim o build e o CI não dependem do back-end rodando.
- **O Biome ignora `src/api/generated`.**
- **Nomes dos tipos gerados:** seguem a rota (`GetWorkspaces200Item`, `PostUsersBody`), porque o back-end declara os schemas direto nas rotas.

Antes de considerar uma tarefa concluída, rode `npm run lint`, `npm test` e `npm run build`.

## Testes e CI

- **Testes de unidade com Vitest** (`vitest.config.mts`), só para lógica pura: regras, formatação, schemas, datas. Rodam no Node, sem navegador nem API. O arquivo fica ao lado do código (`member-rules.test.ts` junto de `member-rules.ts`); nomes dos testes (`it(...)`) em **inglês**, como no back-end. Lógica nova com regra (cálculo, decisão, formatação) **sai do componente ou do hook para uma função pura e ganha teste**; foi assim com as contas do calendário (`lib/calendar.ts`) e o `buildTree` (exportado de `use-page-tree.ts`).
- **Fuso fixo** em `America/Sao_Paulo` no `test.env`: o CI roda em UTC, e datas de calendário mudariam de dia.
- **Windows:** rode pelo PowerShell ou CMD. No Git Bash o Vitest carrega o executor duas vezes (caminho `c:` × `C:`) e falha com "Cannot read properties of undefined (reading 'config')".
- **Com o Vitest instalado, o Biome liga as regras de teste:** `noFocusedTests` acusa qualquer função chamada `fit`, `fdescribe` etc. (por isso o `fitHeight` do título da página).
- **E2E (Playwright, `../e2e/`, fora deste app):** um arquivo por fluxo em `e2e/tests/`, com os helpers de `e2e/support/app.ts` (`createUser`, `signIn`, `createWorkspace`, `createPage`, `addMember`, `createShareLink`, `patch`, `openAs`, `waitSynced`). Montam a cena pela API e só usam a interface no que está sendo testado. O que a API não oferece (versões antigas no histórico) vai direto ao banco dos E2E por `e2e/support/db.ts` (`addVersions`, `deleteVersion`), com o código do back-end. `openAs(..., { before })` prepara o navegador antes de abrir (ex.: `context.routeWebSocket(//collab//, () => {})` para o servidor do editor "sumir" sem cortar o resto da rede). **Depois de uma tecla que muda o foco ou a opção ativa (setas do calendário, letra no Select), espere o efeito antes da próxima tecla**: o foco e a opção mudam no render seguinte. O Playwright sobe a API na 3334 (banco `collab-notes-e2e`, recriado) e o front buildado na 3100 com `NEXT_DIST_DIR=.next-e2e` (por isso o `distDir` do `next.config.ts` lê essa variável). Seletores por papel e texto (`getByRole`, `getByLabel`): itens de menu são `menuitem`, não `button`. Antes de clicar num botão de formulário de uma tela estática (login, cadastro), espere a hidratação (`hydrated`), senão o clique faz o envio nativo do navegador. Mudou um fluxo coberto? Rode `npx playwright test` em `e2e/`.
- **CI:** `.github/workflows/frontend.yml` (na raiz do repositório) roda `lint`, `test` e `build` com Node 26. Só dispara quando mudam `collab-notes-app-frontend/**`, o `biome.json` da raiz ou o próprio workflow; o build não precisa do back-end, porque o código do Orval é versionado.
