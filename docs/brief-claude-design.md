# Brief de design — Collab Notes (front-end)

Você vai desenhar as interfaces de um **editor de documentos colaborativo em blocos**: várias pessoas editam a mesma página ao mesmo tempo e veem os cursores umas das outras. O back-end já está pronto. Este brief descreve o que ele permite fazer, para que cada tela corresponda a algo que existe de verdade.

- **Idioma da interface:** português do Brasil.
- **Identidade visual:** própria. O produto segue o conceito de "páginas em blocos dentro de workspaces", mas não deve copiar o visual de nenhum produto existente.
- **Prioridade:** desktop primeiro, com versões responsivas para tablet e celular.
- **Editor:** o conteúdo das páginas é editado com o BlockNote (blocos de texto, títulos, listas, checklists, citações, código). O design deve envolver o editor, sem redesenhar a edição de blocos em si.

---

## 1. Conceitos

| Conceito | O que é |
|---|---|
| **Usuário** | Pessoa com conta (nome, email, senha). |
| **Workspace** | Espaço de trabalho com membros. Toda página pertence a um workspace, não a uma pessoa. Um usuário pode estar em vários workspaces. |
| **Papel** | Nível de acesso no workspace: `owner` (dono), `editor` ou `viewer` (leitor). |
| **Página** | Documento com título, ícone (emoji) e conteúdo. Páginas formam uma **árvore**: cada uma pode ter subpáginas. |
| **Lixeira** | Página arquivada. Não é apagada: some da árvore e pode ser restaurada. |
| **Versão** | Foto do conteúdo da página num momento, gravada automaticamente. |
| **Link de compartilhamento** | Link público que dá acesso a **uma** página para quem não é membro, como leitor ou editor. |

### Permissões (o que mostrar ou esconder)

| Ação | viewer | editor | owner |
|---|:-:|:-:|:-:|
| Ver árvore, páginas, membros, histórico | ✓ | ✓ | ✓ |
| Editar conteúdo, título e ícone; criar, mover e arquivar páginas | | ✓ | ✓ |
| Ver a lixeira | ✓ | ✓ | ✓ |
| Restaurar da lixeira, restaurar versão | | ✓ | ✓ |
| Criar, listar e revogar links de compartilhamento | | ✓ | ✓ |
| Adicionar e remover membros, mudar papéis | | | ✓ |
| Renomear e excluir o workspace | | | ✓ |

Ações não permitidas devem ser **escondidas ou desabilitadas** com uma explicação ("Somente editores podem…"), não deixadas para gerar erro.

---

## 2. Telas

Cada tela segue o mesmo roteiro: **objetivo**, **quem acessa**, **layout**, **o que mostra**, **ações**, **estados** e **celular**. As rotas são sugestões, para dar contexto de navegação.

### Mapa de navegação

```
Sem login:   Cadastro ⇄ Login        Página pública (/s/:token)
                 │
Logado:      Boas-vindas (sem workspace)
                 │
             App ── barra lateral (sempre visível no desktop)
              ├── Início do workspace
              ├── Página ── painel Histórico · modal Compartilhar
              ├── Lixeira
              ├── Membros
              ├── Configurações do workspace
              └── Perfil
```

---

### T1. Cadastro — `/cadastro`

- **Objetivo:** criar uma conta.
- **Quem acessa:** qualquer pessoa sem login.
- **Layout:** página centralizada com o nome do produto, um formulário curto e o link "Já tenho conta → Entrar".
- **Campos:**
  - Nome (2 a 120 caracteres);
  - Email;
  - Senha (mínimo 6), com botão de mostrar e ocultar.
- **Ações:** **Criar conta**. Depois de criar, a pessoa entra direto, sem passar pelo login, e vai para T3.
- **Estados:**
  - validação no próprio campo, antes de enviar;
  - botão em carregamento;
  - "Email já cadastrado" junto ao campo de email, com o atalho "Entrar".
- **Celular:** o mesmo formulário em largura total.

### T2. Login — `/entrar`

- **Objetivo:** entrar na conta.
- **Quem acessa:** qualquer pessoa sem login.
- **Layout:** igual ao T1, com o link "Criar conta".
- **Campos:** email e senha.
- **Ações:** **Entrar**. Vai para o último workspace usado ou, se a pessoa não tiver nenhum, para T3.
- **Estados:**
  - "Email ou senha inválidos", uma mensagem só, acima do formulário;
  - "Sua sessão expirou. Entre de novo.", quando a pessoa foi deslogada (T17).
  - O email pode ser digitado com qualquer combinação de maiúsculas e minúsculas.
- **Celular:** largura total.

### T3. Boas-vindas — `/bem-vindo`

- **Objetivo:** primeiro acesso de quem ainda não está em nenhum workspace.
- **Quem acessa:** usuário logado sem workspaces.
- **Layout:** tela cheia, sem barra lateral, com uma ilustração ou mensagem de boas-vindas.
- **Ações:**
  - **Criar meu primeiro workspace:** campo de nome (1 a 120 caracteres) e um botão. Vai para T5 do workspace criado.
  - Um texto explica que, para entrar no workspace de outra pessoa, basta passar o email para quem é dono dele. Não existe convite por link para workspaces.
- **Celular:** igual.

### T4. Estrutura do app e barra lateral

A moldura de todas as telas logadas, exceto T3.

- **Layout (desktop):** barra lateral fixa à esquerda, redimensionável e recolhível, com o conteúdo à direita.
- **Barra lateral, de cima para baixo:**
  1. **Seletor de workspace:** nome do workspace atual. Ao abrir, lista todos os workspaces da pessoa com o selo do papel em cada um, e no fim tem "Criar workspace" (abre T7).
  2. **Árvore de páginas** (ver abaixo).
  3. **"Nova página":** cria na raiz. Só para editor e owner.
  4. **Rodapé:** Lixeira (T9), Membros (T14), Configurações (T15, só owner) e o avatar da conta com o menu Perfil (T16) e Sair.
- **Árvore de páginas:**
  - Cada item tem: seta de expandir, quando há subpáginas; ícone (emoji ou um ícone padrão); título; e, no hover, os botões "+" (criar subpágina) e "⋯" (menu).
  - **Menu "⋯":** Renomear (edita na própria linha), Trocar ícone (seletor de emoji, com a opção "remover"), Nova subpágina, Arquivar (abre T8).
  - **Arrastar e soltar:** solta *entre* itens para reordenar e *sobre* um item para virar subpágina dele.
    - Durante o arraste, a própria página e todas as subpáginas dela aparecem como **alvo inválido** (cursor e cor de "proibido").
    - Itens arquivados não aparecem na árvore, então não são alvo.
  - A página aberta fica destacada, e os ancestrais dela ficam expandidos.
  - **Viewer:** sem "+", sem "⋯" de edição e sem arrastar.
- **Ao vivo:** mudanças feitas por outras pessoas aparecem na hora (página criada, renomeada, movida, arquivada ou restaurada; nome do workspace). O item alterado recebe um destaque passageiro e, no hover, mostra quem mudou ("Bruno moveu agora").
- **Estados:**
  - skeleton da árvore ao carregar;
  - árvore vazia: "Nenhuma página ainda" e, para editores, o botão "Criar página".
- **Celular:** a barra lateral vira uma gaveta aberta por um botão de menu no topo. Em vez de arrastar, o menu "⋯" ganha a ação "Mover para…", que abre uma lista para escolher o destino, com os destinos inválidos desabilitados.

### T5. Início do workspace — `/w/:workspaceId`

- **Objetivo:** ponto de partida quando nenhuma página está aberta.
- **Quem acessa:** qualquer membro.
- **Layout:** área de conteúdo com o nome do workspace e o selo do papel da pessoa.
- **O que mostra:**
  - as páginas de primeiro nível em cartões ou lista (ícone e título);
  - um resumo de membros (avatares e "Ver todos" → T14).
- **Ações:** "Nova página" (editor e owner) e abrir uma página.
- **Estados:**
  - workspace sem páginas: um estado vazio que convida a criar a primeira;
  - para o viewer: "Ainda não há páginas aqui."
- **Celular:** lista em uma coluna.

### T6. Página — `/w/:workspaceId/p/:pageId`

A tela principal do produto.

- **Objetivo:** ler e editar uma página junto com outras pessoas.
- **Quem acessa:** qualquer membro. Viewer só lê.
- **Layout:**
  - **Barra superior:**
    - breadcrumb com a posição na árvore (ancestrais clicáveis);
    - à direita, **avatares de presença** (quem está na página agora; se forem muitos, "+3"), o **indicador de conexão**, **Compartilhar** (T11, editor e owner), **Histórico** (T10) e o menu "⋯" (Arquivar e "Copiar link da página", que é o link interno para membros).
  - **Cabeçalho da página:** ícone grande, clicável para trocar, e o **título** editável direto (até 255 caracteres; vazio volta a "Sem título").
  - **Corpo:** o editor de blocos (BlockNote), numa coluna de leitura confortável.
- **Colaboração:**
  - cada pessoa conectada tem uma cor;
  - o cursor e a seleção dela aparecem no texto, com uma etiqueta com o nome;
  - o avatar dela na barra superior tem a mesma cor.
- **Indicador de conexão** (pequeno e discreto):
  - **Conectando…**, ao abrir a página;
  - **Sincronizado**, o estado normal;
  - **Sem conexão — suas edições serão enviadas quando voltar**;
  - **Reconectando…**
  - A edição **nunca trava** por falta de rede.
- **Modo leitura**, com o editor somente leitura e uma faixa discreta abaixo do cabeçalho:
  - viewer: "Você tem acesso somente leitura";
  - página na lixeira: faixa de destaque "Esta página está na lixeira", com **Restaurar** para editores, que volta ao modo normal na hora.
- **Estados:**
  - skeleton do cabeçalho e do corpo ao carregar;
  - página inexistente ou de outro workspace: T17 "não encontrado";
  - desconexões de acesso: ver seção 3.2.
- **Celular:**
  - a barra superior se compacta: breadcrumb reduzido ao pai e as ações num menu "⋯";
  - a presença aparece como uma pilha de avatares;
  - o histórico abre em tela cheia.

### T7. Criar workspace (modal)

- **Objetivo:** criar um workspace novo.
- **Quem acessa:** qualquer usuário logado. Quem cria vira owner.
- **Conteúdo:** o campo Nome (1 a 120 caracteres) e os botões Criar e Cancelar.
- **Depois:** vai para T5 do workspace novo.
- **Celular:** uma folha que sobe da parte de baixo da tela (bottom sheet).

### T8. Arquivar página (confirmação)

- **Objetivo:** mandar uma página para a lixeira.
- **Quem acessa:** editor e owner.
- **Conteúdo:**
  - "Arquivar **<título>**?";
  - se houver subpáginas: "As **N subpáginas** também irão para a lixeira";
  - nota: "Você pode restaurar pela Lixeira".
- **Ações:** Arquivar e Cancelar.
- **Depois:**
  - toast "Página arquivada", com a ação **Desfazer**, que restaura;
  - se a página arquivada estava aberta, o app vai para o pai dela ou para T5.

### T9. Lixeira — `/w/:workspaceId/lixeira`

- **Objetivo:** ver e recuperar páginas arquivadas.
- **Quem acessa:** qualquer membro vê. Só editor e owner restauram.
- **Layout:** lista com uma linha por página arquivada.
- **O que mostra:**
  - ícone e título;
  - "arquivada há 2 dias", com a data completa no hover;
  - as subpáginas arquivadas junto aparecem agrupadas sob a página pai, recolhíveis.
  - Ordem: arquivadas mais recentemente primeiro.
- **Ações:**
  - **Restaurar**, que traz a página e as subpáginas arquivadas com ela;
  - clicar abre a página em modo leitura (T6, faixa "na lixeira").
- **Depois de restaurar:**
  - toast "Página restaurada";
  - se a página pai ainda estiver na lixeira: "Página restaurada na raiz, porque a página de origem ainda está na lixeira".
- **Estados:** lixeira vazia, com "Nada por aqui. Páginas arquivadas aparecem aqui."
- **Não existe:** excluir definitivamente nem esvaziar a lixeira.
- **Celular:** a mesma lista.

### T10. Histórico de versões (painel lateral da página)

- **Objetivo:** ver como a página era antes e recuperar uma versão.
- **Quem acessa:** qualquer membro vê. Só editor e owner restauram.
- **Layout:** painel à direita da página, com a lista de versões. Ao escolher uma, a **prévia** substitui o editor em modo leitura, com uma faixa "Vendo a versão de 12/03, 14:20" e o botão "Voltar à versão atual".
- **O que mostra:**
  - versões agrupadas por dia ("Hoje", "Ontem", "12 de março"), cada uma com a hora e o tamanho;
  - um texto curto explica a frequência: "Versões automáticas: todas das últimas 24 h, depois uma por hora, por dia e por semana".
- **Ações:**
  - selecionar uma versão para ver a prévia;
  - **Restaurar como cópia**, com a confirmação "Será criada uma página nova, '<título> (restaurada)', ao lado desta. A página atual não muda";
  - depois de restaurar, um toast com **Abrir cópia**.
- **Estados:**
  - carregando mais itens no fim da lista (rolagem infinita, de 20 em 20);
  - página sem versões ainda: "As versões aparecem automaticamente enquanto a página é editada";
  - versão que deixou de existir: "Esta versão não está mais disponível", e a lista é recarregada.
- **Celular:** tela cheia, com a lista e a prévia em etapas (lista → prévia).

### T11. Compartilhar (modal da página)

- **Objetivo:** dar acesso a **esta página** para quem não é membro, por um link.
- **Quem acessa:** editor e owner.
- **Layout:** modal com duas partes.
  1. **Criar link:**
     - escolha do papel: **Leitor**, o padrão, ou **Editor** (edita o conteúdo, mas não o título);
     - escolha da validade: **Sem validade** ou **Até…** (data e hora, que precisa estar no futuro);
     - botão **Criar link**.
  2. **Links ativos:** lista com papel, validade ("expira em 3 dias" ou "sem validade"), quem criou e quando, e o botão **Revogar**.
- **Estado "link criado"**, que precisa de destaque:
  - o link completo num campo somente leitura, com **Copiar**;
  - o aviso: "Copie agora. Por segurança, este link não poderá ser exibido de novo."
  - Ao fechar, o link vira só uma linha na lista, **sem a URL**.
- **Revogar:** confirmação "Quem estiver usando este link perde o acesso na hora".
- **Rodapé:** "Para dar acesso a todas as páginas do workspace, adicione a pessoa em **Membros**" (→ T14, só owner).
- **Estados:** nenhum link ainda; data no passado, com "A data de expiração precisa estar no futuro".
- **Celular:** tela cheia.

### T12. Página pública — `/s/:token`

- **Objetivo:** abrir a página compartilhada sem conta.
- **Quem acessa:** qualquer pessoa com o link.
- **Layout:**
  - **Barra superior simples:** nome do produto, ícone e título da página (fixos), o selo **Leitor** ou **Editor**, a presença e o indicador de conexão.
  - Sem barra lateral, sem breadcrumb e sem ações de página.
  - **Corpo:** o mesmo editor da T6.
- **Quem entra pelo link:**
  - escolhe ou recebe um apelido e uma cor para aparecer na presença como **Convidado**;
  - com link de **Editor**, edita o conteúdo em tempo real;
  - com link de **Leitor**, só lê.
- **Convite à conta:** um CTA discreto "Criar conta" (T1). Ter conta não dá acesso ao workspace; para isso é preciso ser adicionado como membro.
- **Estados:**
  - **link revogado ou expirado durante o uso:** o editor vira somente leitura, com a faixa "Este link não está mais ativo";
  - **página excluída:** "Esta página foi excluída".
- **Celular:** igual à T6, com a barra compacta.

### T13. Link inválido — `/s/:token`, quando o link não abre

- **Objetivo:** explicar que o link não funciona.
- **Conteúdo:**
  - **"Link inválido ou expirado"**, uma mensagem só, que **não** diz se o link expirou, foi revogado ou se a página está na lixeira;
  - a sugestão "Peça um link novo a quem compartilhou";
  - os botões "Entrar" e "Criar conta".

### T14. Membros — `/w/:workspaceId/membros`

- **Objetivo:** ver e gerenciar quem está no workspace.
- **Quem acessa:** qualquer membro vê. Só owner gerencia.
- **Layout:**
  - no topo, para owner: o formulário **Adicionar membro**, com email, papel (padrão Leitor) e o botão Adicionar;
  - abaixo, a lista de membros.
- **O que mostra:** avatar, nome, email, o **papel** (um seletor para o owner; um selo para os demais) e "membro desde". A própria pessoa aparece marcada como "você".
- **Ações (owner):**
  - mudar papel;
  - **Remover**, com a confirmação "<nome> perde acesso a todas as páginas na hora".
  - **Último owner:** se só existir um owner, o seletor de papel e o Remover dele ficam desabilitados, com a dica "O workspace precisa ter pelo menos um owner".
- **Erros ao adicionar:**
  - "Usuário não encontrado", com a dica: "A pessoa precisa criar uma conta primeiro";
  - "Usuário já é membro do workspace".
- **Ao vivo:** membros adicionados, alterados ou removidos por outro owner aparecem na hora.
- **Não existe:** convite por email para quem não tem conta, "sair do workspace" e transferir propriedade.
- **Celular:** cartões em vez de tabela, e o papel num menu.

### T15. Configurações do workspace — `/w/:workspaceId/configuracoes`

- **Objetivo:** gerenciar o workspace.
- **Quem acessa:** só owner. Os outros papéis não veem o item.
- **Seções:**
  1. **Geral:** campo Nome (1 a 120 caracteres) e o botão Salvar.
  2. **Zona de perigo:** **Excluir workspace**.
     - Confirmação forte: o texto "Todas as páginas, versões e links serão excluídos para sempre. Quem estiver com páginas abertas será desconectado", e a pessoa precisa **digitar o nome do workspace** para liberar o botão.
     - Depois, vai para outro workspace ou para T3.
- **Celular:** uma coluna.

### T16. Perfil — `/perfil`

- **Objetivo:** gerenciar a própria conta.
- **Quem acessa:** usuário logado.
- **Seções:**
  1. **Dados:** nome e email, editáveis, e o botão Salvar.
     - Erro: "Email já cadastrado". O email é guardado em minúsculas.
  2. **Senha:** senha atual, nova senha e o botão Trocar senha.
     - Aviso antes de confirmar: "Você será desconectado de todos os dispositivos, inclusive este".
     - Depois, vai para T2 com a mensagem "Senha alterada. Entre de novo."
     - Erro: "Senha atual incorreta".
  3. **Sair:** encerra a sessão neste dispositivo.
  4. **Zona de perigo:** **Excluir conta**.
     - A confirmação lista **os workspaces que a pessoa criou**, que serão excluídos junto com todas as páginas, mesmo que outras pessoas os usem.
     - A pessoa precisa digitar **EXCLUIR** para liberar o botão. Não peça a senha: o back-end não a confere nessa ação, e pedir daria uma falsa sensação de segurança.
- **Celular:** uma coluna.

### T17. Telas de sistema

| Tela | Quando aparece | Conteúdo |
|---|---|---|
| **Não encontrado** | Página ou workspace que não existe, ou ao qual a pessoa não tem acesso (o back-end não distingue os dois casos) | "Não encontramos esta página" e "Voltar ao início" |
| **Sem acesso** | A pessoa foi removida do workspace enquanto usava (seção 3.2) | "Você não tem mais acesso a este workspace" e "Voltar" |
| **Página excluída** | O workspace foi excluído enquanto a página estava aberta | "Esta página foi excluída" e "Voltar" |
| **Sessão expirada** | A renovação automática da sessão falhou | Vai para T2 com "Sua sessão expirou. Entre de novo." |
| **Erro inesperado** | Falha do servidor | "Algo deu errado" e "Tentar de novo" |

---

## 3. Estados que precisam de desenho

### 3.1 Gerais
- Carregamento (skeletons para a árvore, a página e as listas).
- Estados vazios: workspace sem páginas, lixeira vazia, página sem versões, nenhum link.
- Toasts de sucesso e de erro.
- Erro genérico: "Erro interno do servidor", com opção de tentar de novo.
- Página ou workspace inexistente ou sem acesso: uma tela de "não encontrado". O back-end responde "não encontrado" também para quem não é membro, então não existe uma tela "sem permissão" para recursos de outros workspaces.

### 3.2 Página aberta: quando a conexão em tempo real cai

| Situação | O que a pessoa vê |
|---|---|
| Rede caiu | Indicador "sem conexão / reconectando". Continua editando, e as edições sincronizam depois. |
| Papel mudou ou a página foi arquivada ou restaurada | Nada de especial: o app reconecta sozinho. Se virou leitura, o editor passa a somente leitura com o aviso do motivo. |
| Removido do workspace ou conta excluída | O editor trava e aparece a tela "Você não tem mais acesso a esta página", com um botão para voltar. |
| Página apagada (workspace excluído) | "Esta página foi excluída", com um botão para voltar. |

---

## 4. Limites de campos

| Campo | Regra |
|---|---|
| Nome do usuário | 2 a 120 caracteres |
| Senha | mínimo 6 |
| Nome do workspace | 1 a 120 caracteres |
| Título da página | 1 a 255 caracteres (padrão "Sem título") |
| Ícone da página | um emoji (até 32 caracteres) ou nenhum |
| Validade do link | opcional; precisa estar no futuro ("A data de expiração precisa estar no futuro") |

---

## 5. Fora do escopo (não desenhar)

Busca, comentários, notificações, menções, upload de imagens ou arquivos, templates, favoritos, convite por email para quem não tem conta, sair do workspace por conta própria, transferir propriedade, esvaziar a lixeira e salvar versão manualmente. Nenhuma dessas funções existe no back-end.

---

## 6. Entregáveis

1. **Fluxos:** cadastro e login → criar o primeiro workspace → criar a primeira página → convidar membro → compartilhar por link.
2. **Telas:** T1 a T17 da seção 2, em desktop, e em celular pelo menos T4 (gaveta e "Mover para…"), T6, T10, T11 e T12.
3. **Componentes:**
   - item da árvore com seus estados (normal, hover, selecionado, arrastando, alvo válido e inválido);
   - avatares de presença e cursor colaborativo;
   - indicador de conexão;
   - selo de papel;
   - aviso de modo leitura;
   - diálogos de confirmação destrutiva;
   - toasts.
4. **Estados** da seção 3.
5. **Tokens:** cores (com tema claro e escuro), tipografia, espaçamentos e a paleta de cores dos cursores, que precisa de cores bem distintas entre si e legíveis nos dois temas.
