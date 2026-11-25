# Handoff: Collab Notes (front-end)

## Overview
Editor de documentos colaborativo em blocos: workspaces com membros e papéis (owner, editor, viewer), árvore de páginas, edição em tempo real com BlockNote (presença e cursores), lixeira, histórico de versões, links públicos e gestão de conta. Interface em **português do Brasil**; rotas em inglês. O comportamento completo e as regras de negócio estão em `brief.md` (fonte da verdade). Este README descreve o design.

## About the Design Files
Os arquivos em `design/` são **referências de design feitas em HTML**: protótipos que mostram aparência e comportamento esperados, **não código de produção**. A tarefa é **recriar estas telas no ambiente do projeto** (React, Vue etc.) com os padrões e bibliotecas dele. Se ainda não houver front-end, sugestão: React + TypeScript, com o BlockNote (`@blocknote/react`) para o editor e Yjs para colaboração.

Para ver os designs, abra `design/Collab Notes.dc.html` num navegador (servido por HTTP local, ex.: `npx serve design`). É um canvas com todas as telas numeradas (1a, 2b, 3c…). Cada tela é uma instância de um componente com props:
- `Pagina.dc.html`: app logado no desktop (props `theme`, `view`, `mode`, `conn`, `role`, `panel`, `sub`, `toast`…).
- `Telas.dc.html`: telas fora do app (auth, boas-vindas, página pública, link inválido, sistema), com `compact` para celular.
- `Mobile.dc.html`: app logado no celular (390 × 844).
- `Landing.dc.html`: landing page da rota `/` (props `theme`, `compact`).

A lógica de cada estado está na classe JS no fim de cada arquivo (`renderVals`, `p2Vals`, `p3Vals`), útil como mapa de estados.

## Fidelity
**Alta fidelidade.** Cores, tipografia, espaçamentos, textos e estados são finais. Recrie com precisão, usando os componentes do codebase quando existirem. O conteúdo das páginas (blocos) é uma representação do BlockNote: **não redesenhe os blocos**; aplique só o tema (fontes, cores, rótulos de cursor).

## Índice de telas (ids no canvas)
- **1a** sistema de design · **1b–1j** T6 Página: claro/escuro, leitor, na lixeira, sem conexão, reconectando, carregando, sem acesso, workspace excluído
- **2a–2e** T4 navegação: seletor de workspace, menu da página, Mover para…, arrastar, mudança ao vivo
- **2f–2h** T5 Início (normal, vazio editor, vazio leitor) · **2i–2j** T8 arquivar + desfazer
- **2k–2n** T9 Lixeira (editor com aviso de raiz, leitor, restaurada, vazia)
- **3a–3g** T10 Histórico (painel, prévia, confirmar cópia, cópia criada, leitor, carregando + versão indisponível, vazio)
- **3h–3k** T11 Compartilhar (form, link criado, vazio + data passada, revogar)
- **3l–3q** T14 Membros (owner, único owner + não encontrado, já é membro, leitor, remover, sair)
- **4a** T7 · **4b–4c** T15 · **4d–4j** T16 (perfil, erros, troca de senha, excluir conta: pendente, pronto, 2 erros de concorrência)
- **5a–5h** T1/T2 · **5i** T3 · **5j–5n** T12 · **5o** T13 · **5p–5q** T17
- **6a–6o** celular
- **7a–7c** landing page `/` (desktop claro, escuro, celular)

## Landing page (`/`)
- Só para visitantes. Com sessão ativa, `/` redireciona para o último workspace usado (localStorage) ou para T3, se não houver nenhum.
- Estrutura: topo (marca, Entrar, Criar conta) · hero (rótulo mono, título 76/700 com letter-spacing −0.035em, lead 19, CTAs de 46px) · imagem do produto (T6 real, 1120 × 700, raio 14) · 4 blocos de função sobre fundo `--side`, cada um com um trecho de UI real · CTA final · rodapé.
- No celular: título 40, blocos em 1 coluna, imagem do produto com a tela T6 de celular (300 × 650).
- A imagem do produto deve ser uma captura estática ou um componente sem interação, não o editor ao vivo.
- Os textos descrevem só funções que existem no back-end. Não acrescentar números, depoimentos ou planos.

## Layout

### App desktop (referência 1280 × 800)
- Grid de 2 colunas: **sidebar 256px** + conteúdo `minmax(0,1fr)`.
- **Sidebar** (fundo `--side`, borda direita 1px `--line`), de cima para baixo:
  - seletor de workspace: monograma 30×30, raio 8, fundo `--fg`; nome 14/600; papel em Space Mono 10.5 maiúsculo;
  - navegação: Início, Membros, Lixeira, Configurações (só owner), itens 14px, padding 6×10, raio 6, item ativo com fundo `--active`;
  - rótulo "PÁGINAS" (mono) e botão "+" (editor/owner);
  - árvore: linhas de 30px, raio 6, recuo de 18px por nível, chevron 14px, emoji ou ícone padrão (retângulo contornado);
  - rodapé: avatar, nome, email.
- **Topo da página**, 52px, borda inferior: breadcrumbs com ancestrais · estado da conexão · pilha de avatares (28px, sobreposição −6px, anel 2px `--bg`) · Histórico (secundário) · Compartilhar (primário, editor/owner) · ⋯ (copiar link, arquivar).
- **Coluna de conteúdo:** max-width 720, padding 56/48; emoji 48px; título 40/700, letter-spacing −0.02em.
- **Painel de histórico:** à direita, 360px, sobre o conteúdo; o conteúdo ganha margin-right de 360.
- **Modais:** centralizados, raio 14, padding 24, sombra `0 24px 60px rgba(0,0,0,.25)`, fundo da tela `rgba(8,18,18,.4)`. Larguras: 420 (confirmações), 440 (T7, T15, troca de senha), 460 (Mover), 560 (Compartilhar).
- **Toast:** centralizado embaixo (bottom 24), fundo `--fg`, texto `--bg`, ponto verde (sucesso) ou vermelho (erro), ação sublinhada (Desfazer / Abrir / Abrir cópia).
- **Telas de área** (Início, Lixeira, Membros, Configurações, Perfil): topo simples "Produto Atlas / Área" ou "Conta / Perfil"; conteúdo com max-width 720–920 e padding 48.

### Telas fora do app
- Marca no topo à esquerda.
- Coluna central de 400px (480 nas boas-vindas), centralizada na vertical no desktop e no topo no celular.
- Campos de 44px, raio 8; botão principal de 44px, largura total.

### Celular
- Topo de 52px: ☰ · título com o ancestral em mono acima · ⋯.
- Faixa de 40px com presença e conexão.
- Navegação em gaveta de 316px; linhas de 44px (alvo de toque mínimo).
- Ações da página em bottom sheet, com linhas de 52px.
- Mover, Compartilhar e Histórico em tela cheia, com botão principal de 48px fixo embaixo.

## Interações e comportamento
Regras completas no `brief.md`. Pontos de design:
- **Permissões:** área inteira proibida fica escondida. Ação proibida dentro de uma tela fica desabilitada: borda tracejada `--fg3`, texto `--fg3`, `cursor:not-allowed`, com o motivo em texto ao lado ou abaixo.
- **Mover:** os destinos inválidos (a própria página e as subpáginas dela) aparecem com opacidade 0.42 e uma nota em mono ("A própria página", "Subpágina dela"). O destino selecionado tem fundo `--accent-soft` e contorno 1.5px `--accent`. No arrasto, a página de origem fica tracejada e esmaecida, as subpáginas ficam com 0.4 e a etiqueta "inválido".
- **Ao vivo:** item da árvore criado ou alterado por outra pessoa ganha fundo com 14% da cor dela e uma etiqueta com o nome. Em Membros, a linha alterada ganha fundo com 8% da cor e a etiqueta "Marina adicionou agora".
- **Conexão:**
  - Sincronizado: ponto `--ok`.
  - Conectando…: anel `--fg3`.
  - Sem conexão: pílula `--warn-soft` com "edições serão enviadas quando voltar".
  - Reconectando…: anel aberto em `--warn`.
  - Sem conexão ou reconectando: avatares com opacidade 0.4. A edição nunca trava.
- **Modo leitura:** faixa abaixo do topo.
  - Leitor: fundo `--side`, cadeado e "Você tem acesso somente leitura".
  - Página na lixeira: fundo `--danger-soft` e botão Restaurar (só editores).
- **Perda de acesso:** o conteúdo fica com opacidade 0.28 e um cartão central mostra o motivo e o botão Voltar.
- **Arquivar:** confirmação com o número de subpáginas. Depois, toast com Desfazer, que some junto com o toast (sugestão: cerca de 8 s, pausando no hover).
- **Histórico:** a lista vem de 20 em 20 ("Carregar mais"). A versão selecionada ganha fundo `--active` e a etiqueta "PRÉVIA". A prévia é somente leitura e tem uma faixa com "Voltar à versão atual" e "Restaurar como cópia". A confirmação explica onde a cópia nasce.
- **Compartilhar:** controles segmentados para papel (Leitor, Editor) e validade (Sem validade, Até uma data). O link criado aparece uma única vez, num bloco `--accent-soft`. Revogar pede confirmação, que avisa do corte imediato.
- **Excluir conta:** grupos "Excluído junto com a conta", "Escolha quem vira owner" e "Você só sai". O botão fica desabilitado (opacidade 0.4, com o motivo) até escolher todos e digitar EXCLUIR. Num erro de concorrência, aparece uma faixa vermelha e o item afetado ganha a etiqueta "Atualizado".
- **Senha:** orientação fixa "De 6 a 72 caracteres", sem contador. Acima de 72 bytes: "A senha pode ter até 72 caracteres (acentos e emojis contam mais)". Botão Mostrar/Ocultar dentro do campo.
- **Erros de campo:** borda `--danger` e mensagem de 12.5px abaixo. Foco: borda `--accent`.
- **Hover:** linhas e itens de menu usam fundo `--hover`; cartões do Início trocam a borda para `--fg3`.

## Estado
- **Sessão:** usuário, renovação automática e motivo de redirecionamento para o login (`expired`, `pwchanged`).
- **Último workspace usado:** guardado em localStorage.
- **Workspace atual:** papel do usuário e árvore normalizada (id, parentId, posição, emoji, título, hasChildren), atualizada pelos eventos ao vivo.
- **Página:** estado da conexão (`connecting | synced | offline | reconnecting`), motivo do modo leitura (`viewer | trashed | null`) e bloqueio (`noaccess | deleted | null`).
- **Presença:** awareness do Yjs com { id, nome, cor, guest }. A cor é `paleta[hash(id) % 10]`.
- **Painéis e modais:** histórico (lista paginada, versão em prévia), compartilhar (links, link recém-criado só em memória) e confirmações.

## Design tokens
Cores em oklch (CSS nativo). Fonte única para os dois temas:

| Token | Claro | Escuro |
|---|---|---|
| --bg | oklch(0.99 0.002 195) | oklch(0.2 0.006 195) |
| --side | oklch(0.97 0.004 195) | oklch(0.175 0.006 195) |
| --surface | #fff | oklch(0.24 0.007 195) |
| --line | oklch(0.91 0.006 195) | oklch(0.3 0.008 195) |
| --hover | oklch(0.94 0.005 195) | oklch(0.26 0.008 195) |
| --active | oklch(0.925 0.012 195) | oklch(0.29 0.02 195) |
| --fg | oklch(0.22 0.012 195) | oklch(0.94 0.005 195) |
| --fg2 | oklch(0.44 0.012 195) | oklch(0.74 0.008 195) |
| --fg3 | oklch(0.6 0.01 195) | oklch(0.57 0.01 195) |
| --accent | oklch(0.5 0.1 195) | oklch(0.78 0.1 195) |
| --accent-fg | #fff | oklch(0.18 0.02 195) |
| --accent-soft | oklch(0.95 0.03 195) | oklch(0.29 0.04 195) |
| --ok | oklch(0.6 0.14 155) | oklch(0.78 0.13 155) |
| --warn / --warn-soft | oklch(0.5 0.11 65) / oklch(0.95 0.045 85) | oklch(0.84 0.11 80) / oklch(0.3 0.05 75) |
| --danger / --danger-soft | oklch(0.53 0.17 25) / oklch(0.95 0.03 25) | oklch(0.72 0.15 25) / oklch(0.29 0.05 25) |
| --code-bg | oklch(0.955 0.004 195) | oklch(0.17 0.006 195) |

**Paleta de presença** (10 cores, uma variante por tema):
- Matizes: 25, 60, 95, 135, 165, 200, 240, 275, 310, 345.
- Tema claro: `oklch(0.56 0.16 H)`, com texto `#fff`.
- Tema escuro: `oklch(0.8 0.12 H)`, com texto `oklch(0.18 0.01 195)`.
- Seleção: `color-mix(in oklch, COR 24%, transparent)`.
- Cursor: barra de 2px com rótulo nome em 600 11px, padding 3×6 e raio `4px 4px 4px 0`.
- Convidado: avatar com inicial; etiqueta "· Convidado" em mono, `--fg3`.

**Tipografia:**
- Schibsted Grotesk (400/500/600/700) na interface e no texto.
- Space Mono (400/700) em metadados, estados, papéis e código.
- Escala:
  - título da página 40/700/1.15;
  - título de área 30/700;
  - título de bloco 22/650;
  - texto 16/400/1.65;
  - interface 14 e 13.5;
  - ajuda 12.5;
  - mono 10.5–11, maiúsculo, letter-spacing 0.05–0.06em.

**Raios:** 4 (checkbox), 5 (badge), 6 (linha da árvore, item de menu), 7 (botão), 8 (campo de auth), 10 (cartão), 12 (popover e bloco vazio), 14 (modal), 999 (pílulas).

**Botões:** altura 32 (barra), 34 (modais), 36–44 (formulários e celular). Tipos:
- primário: `--accent`, texto 600;
- secundário: borda `--line` e fundo `--surface`;
- fantasma: transparente, `--fg2`;
- perigo: `--danger`, texto `--surface`;
- desabilitado: tracejado.

**Sombras:**
- menus: `0 16px 40px rgba(0,0,0,.18)`;
- modal: `0 24px 60px rgba(0,0,0,.25)`;
- toast: `0 10px 30px rgba(0,0,0,.22)`;
- painel: `-12px 0 32px rgba(0,0,0,.06)`.

**Espaçamento:** base de 2 e 4 px; os mais usados são 6, 8, 10, 12, 14, 16, 20, 24, 32, 40, 48 e 56.

## Assets
- Sem imagens. Ícones: SVGs simples feitos à mão (chevron, cadeado, documento, menu); troque pela biblioteca de ícones do projeto.
- Ícones de página são emojis escolhidos pelo usuário.
- Avatares usam iniciais, porque o back-end não guarda foto.
- Fontes: Google Fonts (Schibsted Grotesk, Space Mono).

## Files
- `screenshots/`: uma imagem por tela, com o mesmo id do canvas (`1b.png`, `3h.png`…). Desktop em 1280 × 800 (1×); celular em 390 × 844 (2×). Use o índice de telas acima para achar cada uma.
- `brief.md`: brief de produto e regras (fonte da verdade do comportamento).
- `design/Collab Notes.dc.html`: canvas com todas as telas.
- `design/Pagina.dc.html`, `design/Telas.dc.html`, `design/Mobile.dc.html`, `design/Landing.dc.html`: componentes das telas.
- `design/support.js`: runtime necessário para abrir os `.dc.html` no navegador.
