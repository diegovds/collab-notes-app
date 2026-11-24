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

## 2. Telas e fluxos

### 2.1 Conta (sem login)
- **Cadastro:** nome (2 a 120 caracteres), email e senha (mínimo 6).
  - Erro conhecido: "Email já cadastrado".
- **Login:** email e senha.
  - Erro: "Email ou senha inválidos". Não revela qual dos dois está errado.
- A sessão se renova sozinha, sem nenhuma tela para isso. Se a renovação falhar, a pessoa volta ao login com uma mensagem curta de "sessão expirada".

### 2.2 Estrutura do app (logado)
**Barra lateral:**
- **Seletor de workspace:** lista os workspaces da pessoa, cada um com o papel dela, e tem a ação "Criar workspace" (nome de 1 a 120 caracteres).
- **Árvore de páginas:**
  - Expandir e recolher subpáginas.
  - Criar página na raiz ou como subpágina.
  - **Arrastar para reordenar ou mover** para dentro de outra página.
  - Menu de contexto: renomear, trocar ícone, criar subpágina, arquivar.
- **Lixeira**, **Membros** e **Configurações do workspace**.
- **Menu da conta:** perfil e sair.

**Estado vazio:** um workspace sem páginas deve convidar a criar a primeira.

**Tudo é ao vivo:** quando outra pessoa cria, renomeia, move, arquiva ou restaura uma página, adiciona ou remove um membro, ou renomeia o workspace, a mudança aparece na hora para todos, sem recarregar. Vale desenhar um destaque sutil e passageiro no item da árvore que mudou ("Bruno moveu esta página").

### 2.3 Página
**Cabeçalho:**
- **Ícone e título:** ícone é um emoji opcional; título com até 255 caracteres e padrão "Sem título".
- **Trilha de navegação:** a posição da página na árvore (breadcrumb).
- **Presença:** avatares de quem está na página agora. Cada pessoa tem uma cor, e o cursor e a seleção dela aparecem no texto com essa cor e o nome.
- **Indicador de conexão:** conectando, sincronizado, sem conexão e reconectando. A edição continua funcionando offline e sincroniza quando a conexão volta, e o indicador deve deixar isso claro sem alarmar.
- **Ações:** Compartilhar, Histórico de versões, Arquivar.

**Corpo:** o editor de blocos.

**Modo leitura**, para viewer ou para página na lixeira: o editor fica somente leitura, com um aviso discreto do motivo.
- Na página arquivada, o aviso fica fixo no topo: "Esta página está na lixeira", com o botão **Restaurar** para editores.

### 2.4 Mover páginas (regras para o arrastar e soltar)
- Uma página **não pode** ser solta dentro de si mesma nem de uma subpágina dela. O alvo deve aparecer como inválido durante o arraste.
- Mover para dentro de uma página arquivada não é permitido.
- A ordem entre irmãs é livre: dá para soltar entre quaisquer duas páginas.

### 2.5 Lixeira
- Lista as páginas arquivadas, das mais recentes para as mais antigas, mostrando título, ícone e data.
- **Arquivar leva as subpáginas junto**. O diálogo de confirmação deve avisar isso quando houver subpáginas.
- **Restaurar** traz a página e as subpáginas que foram arquivadas com ela. Se a página pai ainda estiver na lixeira, a restaurada volta para a **raiz** da árvore. Avise isso com um toast.
- A exclusão definitiva não existe no back-end. Não desenhe "Esvaziar lixeira".

### 2.6 Histórico de versões (painel ou modal da página)
**Como as versões funcionam:**
- As versões são gravadas **automaticamente** enquanto se edita e quando todos saem da página. Não existe "salvar versão" manual.
- Elas ficam mais espaçadas com o tempo: todas das últimas 24 h, uma por hora até 7 dias, uma por dia até 30 dias e uma por semana depois. Uma frase curta pode explicar isso.

**A lista:**
- Mostra a data e hora (agrupar por dia ajuda) e o tamanho.
- Usa **rolagem infinita**, porque vem em páginas de 20.

**A prévia:** ao selecionar uma versão, mostre o conteúdo dela em modo leitura.

**Restaurar:**
- Restaurar **não substitui a página atual**: cria uma **página nova** chamada "<título> (restaurada)", ao lado da original. O botão e a confirmação devem deixar isso explícito, por exemplo "Restaurar como cópia".
- Depois de restaurar, ofereça "Abrir cópia".
- Uma versão pode deixar de existir entre a listagem e o clique. Nesse caso, mostre "Esta versão não está mais disponível" e recarregue a lista.

### 2.7 Compartilhar (modal da página)
**Criar link:**
- Escolha o papel (**Leitor** ou **Editor**) e a validade (sem validade ou uma data e hora futura).
- O link completo aparece **uma única vez**, logo após criar, com destaque, um botão Copiar e o aviso "Copie agora: este link não poderá ser exibido de novo".

**Links existentes:**
- Mostram papel, validade e data de criação, mas **não** o link em si.
- Para cada um há a ação **Revogar**. Quem estiver conectado por aquele link perde o acesso na hora.

Links e membros são coisas diferentes: o modal pode lembrar que, para dar acesso ao workspace inteiro, o caminho é "Membros".

### 2.8 Página aberta por link público (sem login)
- Mostra só a página: sem barra lateral e sem árvore.
- Leva um selo "Leitor" ou "Editor".
- Quem entra por link de editor edita **o conteúdo** em tempo real como os membros, aparecendo na presença como **convidado**. **Título e ícone ficam fixos** para convidados, mesmo com link de editor.
- **Estados de erro:**
  - link inválido, expirado ou com a página na lixeira: uma tela única "Link inválido ou expirado", sem dizer qual dos casos;
  - link revogado ou expirado **durante** o uso: a página fica somente leitura com o aviso "Este link não está mais ativo".

### 2.9 Membros (modal ou página do workspace)
- **Lista:** nome, email, papel e data de entrada.
- **Adicionar (owner):** informe o **email de alguém que já tem conta** e escolha o papel (padrão: Leitor).
  - Não há convite por email para quem não tem conta. Se o email não tiver conta, mostre "Usuário não encontrado".
  - Se a pessoa já for membro: "Usuário já é membro do workspace".
- **Mudar papel e remover (owner).**
  - O workspace precisa ter sempre pelo menos um owner. Rebaixar ou remover o último mostra "O workspace precisa ter pelo menos um owner". O ideal é já desabilitar a ação.
  - Quem é removido ou tem o papel alterado é desconectado da página na hora (ver 3.2).
- Não há "sair do workspace" por conta própria nem transferência de propriedade.

### 2.10 Configurações do workspace (owner)
- Renomear.
- **Excluir workspace:** é uma ação destrutiva e definitiva, que leva todas as páginas, então a confirmação deve ser forte (digitar o nome). Quem estiver com páginas abertas é desconectado.

### 2.11 Perfil
- Editar nome e email. Se o email já for de outra pessoa: "Email já cadastrado".
- **Trocar senha:** exige a senha atual e a nova. Senha atual errada: "Senha atual incorreta". Trocar a senha **encerra todas as sessões, inclusive a atual**: avise antes de confirmar e, depois, leve a pessoa ao login ("Senha alterada. Entre de novo.").
- **Excluir conta:** destrutivo. A confirmação deve avisar que **os workspaces criados pela pessoa serão excluídos junto**, com todas as páginas, mesmo que outras pessoas os usem.
- **Sair.**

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
2. **Telas:** todas as da seção 2, em desktop, e as principais em celular (página, árvore em gaveta e compartilhar).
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
