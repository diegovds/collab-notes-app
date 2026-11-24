# Brief de design — Collab Notes (front-end)

Você vai desenhar as interfaces de um **editor de documentos colaborativo em blocos**: várias pessoas editam a mesma página ao mesmo tempo e veem os cursores umas das outras. O back-end já está pronto. Este brief descreve o que ele permite fazer, para que cada tela corresponda a algo que existe de verdade.

- **Idioma da interface:** português do Brasil.
- **Identidade visual:** própria. O produto segue o conceito de "páginas em blocos dentro de workspaces", mas não deve copiar o visual de nenhum produto existente.
- **Prioridade:** desktop primeiro, com versões responsivas para celular. O **tablet** é um layout intermediário que sai do responsivo, sem telas próprias.
- **Editor:** o conteúdo das páginas é editado com o BlockNote (blocos de texto, títulos, listas, checklists, citações, código). O design deve envolver o editor, sem redesenhar a edição de blocos em si: aplique o tema (fontes, cores e os rótulos dos cursores) e trate o editor como uma área real da tela.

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

Ações não permitidas nunca ficam disponíveis para gerar erro. A regra é única:
- **Área inteira** que o papel não pode usar (por exemplo, Configurações do workspace para quem não é owner): **escondida**, sem nenhum acesso visível.
- **Ação dentro de uma tela** que o papel não pode fazer (por exemplo, Restaurar para um viewer, ou remover o último owner): **desabilitada, com a explicação** ("Somente editores podem restaurar", "O workspace precisa ter pelo menos um owner").

---

## 2. Telas

Esta seção diz **o que** cada tela precisa oferecer: informações, ações, regras e estados. **Layout, composição, componentes e visual ficam a seu critério.** Inclusive a decisão de fazer algo como página, modal ou painel, exceto quando o comportamento depender disso. As rotas (URLs) são **em inglês**, por convenção do projeto. Os textos da interface continuam em português.

Cada tela tem: **objetivo**, **quem acessa**, **informações**, **ações**, **regras** e **estados**.

### Mapa de navegação

```
Sem login:   Cadastro ⇄ Login        Página pública (/share/:token)
                 │
Logado:      Boas-vindas (sem workspace)
                 │
             App (navegação do workspace sempre acessível)
              ├── Início do workspace
              ├── Página ── Histórico de versões · Compartilhar
              ├── Lixeira
              ├── Membros
              ├── Configurações do workspace
              └── Perfil
```

---

### T1. Cadastro — `/sign-up`

- **Objetivo:** criar uma conta.
- **Quem acessa:** qualquer pessoa sem login.
- **Informações:**
  - nome (2 a 120 caracteres);
  - email;
  - senha (mínimo 6), que deve poder ser mostrada e ocultada.
- **Ações:**
  - criar a conta;
  - ir para o login.
- **Regras:** depois de criar, a pessoa já entra (o front faz o login sozinho) e vai para T3.
- **Estados:**
  - validação dos campos antes de enviar;
  - enviando;
  - "Email já cadastrado", com um atalho para entrar.

### T2. Login — `/sign-in`

- **Objetivo:** entrar na conta.
- **Quem acessa:** qualquer pessoa sem login.
- **Informações:** email e senha.
- **Ações:**
  - entrar;
  - ir para o cadastro.
- **Regras:**
  - depois de entrar, vai para o último workspace usado ou, se não houver nenhum, para T3. "Último usado" é guardado só no navegador; o back-end não registra. Num navegador novo, vai para o primeiro workspace da lista;
  - o email não diferencia maiúsculas de minúsculas.
- **Estados:**
  - "Email ou senha inválidos" (uma mensagem só, sem dizer qual dos dois está errado);
  - "Sua sessão expirou. Entre de novo.", ao chegar por expiração (T17);
  - "Senha alterada. Entre de novo.", ao chegar pela troca de senha (T16).

### T3. Boas-vindas — `/welcome`

- **Objetivo:** primeiro passo de quem ainda não está em nenhum workspace.
- **Quem acessa:** usuário logado sem workspaces.
- **Ações:** criar o primeiro workspace, com um nome de 1 a 120 caracteres. Depois, vai para T5.
- **Regras:** a tela explica que, para entrar no workspace de outra pessoa, basta passar o email para quem é dono dele. Não existe convite por link para workspaces.

### T4. Navegação do workspace

Presente em todas as telas logadas, exceto T3.

- **Objetivo:** trocar de workspace, navegar pela árvore de páginas e chegar às áreas do workspace.
- **Informações:**
  - o workspace atual e a lista de todos os workspaces da pessoa, cada um com o papel dela;
  - a **árvore de páginas**: ícone (emoji ou um ícone padrão), título e se há subpáginas;
  - a página aberta, com os ancestrais visíveis;
  - acessos à Lixeira (T9), Membros (T14), Configurações (T15, só owner) e à conta (Perfil T16 e Sair).
- **Ações:**
  - trocar de workspace e criar workspace (T7);
  - expandir e recolher subpáginas;
  - **editor e owner:**
    - criar página na raiz e subpágina;
    - renomear;
    - trocar ou remover o ícone (emoji);
    - arquivar (T8);
    - **mover**: reordenar entre irmãs ou colocar dentro de outra página.
- **Regras:**
  - **Mover:** uma página não pode ir para dentro de si mesma nem de uma subpágina dela. Esses destinos precisam aparecer como inválidos enquanto a pessoa escolhe o destino, e não só falhar depois. Páginas arquivadas não aparecem na árvore, então não são destino.
  - **Mover sem arrastar:** em telas de toque, precisa haver uma forma de mover sem arrastar, por exemplo "Mover para…".
  - **Viewer:** não vê as ações de edição.
  - **Ao vivo:** mudanças feitas por outras pessoas (página criada, renomeada, movida, arquivada ou restaurada; nome do workspace) aparecem na hora, sem recarregar. É bom indicar o que mudou e quem mudou.
- **Estados:**
  - carregando a árvore;
  - árvore vazia, com o convite a criar a primeira página para editores.

### T5. Início do workspace — `/workspaces/:workspaceId`

- **Objetivo:** ponto de partida quando nenhuma página está aberta.
- **Quem acessa:** qualquer membro.
- **Informações:**
  - o nome do workspace e o papel da pessoa nele;
  - as páginas de primeiro nível;
  - um resumo de quem são os membros.
- **Ações:**
  - abrir uma página;
  - criar página (editor e owner);
  - ir para Membros.
- **Estados:** workspace sem páginas, com mensagens diferentes para editores (convite a criar) e para viewers ("Ainda não há páginas aqui").

### T6. Página — `/workspaces/:workspaceId/pages/:pageId`

A tela principal do produto.

- **Objetivo:** ler e editar uma página junto com outras pessoas.
- **Quem acessa:** qualquer membro. Viewer só lê.
- **Informações:**
  - **onde a página está na árvore** (ancestrais navegáveis);
  - **ícone e título**;
  - **o conteúdo**, no editor de blocos (BlockNote);
  - **quem está na página agora**, com cada pessoa numa cor; o cursor e a seleção de cada uma aparecem no texto, com o nome;
  - **cores de presença:**
    - uma paleta fixa de 8 a 10 cores, bem distintas entre si e legíveis nos dois temas;
    - a cor de cada pessoa sai do **id dela** (o id do usuário; para convidados, o da sessão) e não muda de uma visita para outra nem entre telas;
    - não há limite de pessoas: com mais pessoas que cores, as **cores se repetem**, e quem diferencia é o **nome**, sempre visível no rótulo do cursor e no avatar. O avatar usa as **iniciais**: o back-end não guarda foto de perfil;
    - a própria pessoa não vê o próprio cursor rotulado;
  - **o estado da conexão**: conectando, sincronizado, sem conexão (as edições serão enviadas quando voltar) e reconectando.
- **Ações:**
  - editar o conteúdo (editor e owner);
  - editar o título (até 255 caracteres; vazio volta a "Sem título") e trocar o ícone (editor e owner);
  - abrir o Histórico de versões (T10), qualquer membro;
  - Compartilhar (T11), só editor e owner;
  - Arquivar (T8), só editor e owner;
  - copiar o link interno da página (para membros).
- **Regras:**
  - a edição **nunca trava** por falta de rede, e a sincronização acontece sozinha quando a conexão volta;
  - **modo leitura:** o editor fica somente leitura e a pessoa precisa entender o motivo:
    - viewer: "Você tem acesso somente leitura";
    - página na lixeira: "Esta página está na lixeira", com **Restaurar** para editores, que volta ao modo de edição na hora.
- **Estados:**
  - carregando;
  - página inexistente ou sem acesso: T17;
  - perda de acesso durante o uso: seção 3.2.

### T7. Criar workspace

- **Objetivo:** criar um workspace novo.
- **Quem acessa:** qualquer usuário logado. Quem cria vira owner.
- **Informações:** nome (1 a 120 caracteres).
- **Regras:** depois de criar, vai para T5 do workspace novo.

### T8. Arquivar página (confirmação)

- **Objetivo:** mandar uma página para a lixeira.
- **Quem acessa:** editor e owner.
- **Informações:**
  - o título da página;
  - **quantas subpáginas** vão junto, se houver;
  - que dá para restaurar pela Lixeira.
- **Regras:**
  - depois de arquivar, deve ser possível **desfazer** na hora (o que restaura a página). Desfazer **nunca falha** porque outra pessoa já restaurou: restaurar uma página que já voltou não faz nada e confirma do mesmo jeito. A ação some quando a confirmação de sucesso some. Só falha se a pessoa perdeu a permissão ou o workspace foi excluído nesse meio-tempo; aí vale o aviso de erro comum;
  - se a página arquivada estava aberta, o app sai dela (vai para o pai ou para T5).

### T9. Lixeira — `/workspaces/:workspaceId/trash`

- **Objetivo:** ver e recuperar páginas arquivadas.
- **Quem acessa:** qualquer membro vê. Só editor e owner restauram.
- **Informações:**
  - as páginas arquivadas, das mais recentes para as mais antigas, com ícone, título e há quanto tempo foram arquivadas;
  - quais subpáginas foram arquivadas junto com cada página.
- **Ações:**
  - restaurar;
  - abrir a página em modo leitura (T6).
- **Regras:**
  - restaurar traz a página e as subpáginas arquivadas com ela;
  - se a página pai ainda estiver na lixeira, a restaurada volta para a **raiz**. A pessoa é avisada **antes**, junto da ação de restaurar ("A página de origem está na lixeira: esta voltará para a raiz"), porque dá para saber de antemão: a própria lixeira mostra que o pai está arquivado. Depois, a confirmação de sucesso repete onde a página ficou;
  - **não existe** excluir definitivamente nem esvaziar a lixeira.
- **Estados:** lixeira vazia.

### T10. Histórico de versões

- **Objetivo:** ver como a página era antes e recuperar uma versão.
- **Quem acessa:** qualquer membro vê. Só editor e owner restauram.
- **Informações:**
  - as versões, das mais recentes para as mais antigas, com data, hora e tamanho;
  - uma explicação curta de como as versões são guardadas: automáticas; todas das últimas 24 h, depois uma por hora até 7 dias, uma por dia até 30 dias e uma por semana.
  - Elas vêm de 20 em 20, então é preciso poder carregar mais.
- **Ações:**
  - ver o conteúdo de uma versão (prévia em modo leitura) e voltar à versão atual;
  - **restaurar como cópia**.
- **Regras:**
  - restaurar **não substitui a página**: cria uma página nova, "<título> (restaurada)", ao lado da original. Isso precisa ficar explícito antes de confirmar;
  - "ao lado da original" quer dizer **sob o mesmo pai**. Se o pai estiver na lixeira, ou se a original não tiver pai, a cópia vai para a **raiz**. A cópia nunca nasce na lixeira, mesmo quando a original está lá: restaurar uma versão de uma página arquivada é um jeito de recuperar o conteúdo sem tirar a original da lixeira;
  - depois de restaurar, deve ser possível abrir a cópia;
  - não existe salvar versão manualmente.
- **Estados:**
  - página sem versões ainda;
  - carregando mais versões;
  - versão que deixou de existir entre a listagem e o clique: "Esta versão não está mais disponível", e a lista é atualizada.

### T11. Compartilhar

- **Objetivo:** dar acesso a **esta página** para quem não é membro, por um link.
- **Quem acessa:** editor e owner.
- **Informações:**
  - os links ativos da página, cada um com o papel, a validade ("expira em 3 dias" ou "sem validade"), quem criou e quando;
  - que, para dar acesso ao workspace inteiro, o caminho é Membros (T14).
- **Ações:**
  - **criar link**:
    - escolhendo o papel: **Leitor** (o padrão) ou **Editor**, que edita o conteúdo mas não o título;
    - e a validade: sem validade ou até uma data e hora futuras;
  - copiar o link recém-criado;
  - **revogar** um link.
- **Regras:**
  - o link completo só pode ser mostrado **uma vez**, logo após criar. Ele não é guardado e não aparece de novo, então a tela precisa deixar claro que é preciso copiar agora;
  - revogar corta na hora o acesso de quem estiver usando o link, e a confirmação precisa dizer isso.
- **Estados:**
  - nenhum link ainda;
  - link recém-criado;
  - data no passado: "A data de expiração precisa estar no futuro".

### T12. Página pública — `/share/:token`

- **Objetivo:** abrir a página compartilhada sem conta.
- **Quem acessa:** qualquer pessoa com o link.
- **Informações:**
  - ícone e título da página (fixos);
  - o papel do link: **Leitor** ou **Editor**;
  - o conteúdo;
  - quem está na página;
  - o estado da conexão.
  - Não mostra árvore, navegação do workspace nem ações de página.
- **Ações:**
  - com link de Editor: editar o conteúdo em tempo real;
  - escolher um apelido para aparecer na presença. **"Convidado" é uma etiqueta ao lado do apelido** ("Ana · Convidado"), nunca o próprio nome. Sem apelido, aparece só "Convidado". Membros nunca levam a etiqueta. Vários convidados sem apelido se diferenciam pela cor;
  - criar conta (T1). Ter conta não dá acesso ao workspace; para isso é preciso ser adicionado como membro.
- **Estados:**
  - link revogado, expirado **ou página enviada para a lixeira** durante o uso: o mesmo estado. O conteúdo fica somente leitura, com "Este link não está mais ativo". Não diga qual foi o motivo, assim como na T13;
  - página excluída: "Esta página foi excluída".

### T13. Link inválido

- **Objetivo:** explicar que o link não funciona.
- **Informações:**
  - **"Link inválido ou expirado"**, uma mensagem só, que não pode dizer se o link expirou, foi revogado ou se a página está na lixeira;
  - a sugestão de pedir um link novo a quem compartilhou.
- **Ações:** entrar ou criar conta.

### T14. Membros — `/workspaces/:workspaceId/members`

- **Objetivo:** ver e gerenciar quem está no workspace.
- **Quem acessa:** qualquer membro vê. Só owner gerencia.
- **Informações:** cada membro com nome, email, papel e desde quando é membro. A própria pessoa aparece identificada.
- **Ações (owner):**
  - **adicionar** pelo email, com o papel (padrão Leitor);
  - **mudar o papel**;
  - **remover**. A confirmação diz que a pessoa perde acesso a todas as páginas na hora.
- **Regras:**
  - só dá para adicionar quem **já tem conta**;
  - o workspace precisa ter **sempre pelo menos um owner**: rebaixar ou remover o último owner não pode ser possível (ação indisponível, com o motivo);
  - **ao vivo:** mudanças feitas por outro owner aparecem na hora;
  - **sair do workspace:** só um **owner** pode, e só quando existe **outro owner**. Ele remove a si mesmo, como faria com outro membro. Mostre como "Sair do workspace" na linha da própria pessoa, com confirmação ("Você perde acesso a todas as páginas"); se ela for o único owner, a ação fica desabilitada com o motivo. Depois de sair, a pessoa vai para outro workspace dela ou, se não houver, para T3 (o mesmo destino de excluir um workspace, T15);
  - **editores e viewers não podem sair sozinhos.** Pela regra da seção 1, a ação aparece **desabilitada**, com o motivo: "Peça a um owner para remover você";
  - na interface, use sempre **"Adicionar"**, nunca "convidar": não existe convite, a pessoa entra na hora;
  - **não existe** convite por email para quem não tem conta nem transferir propriedade (para passar o workspace a outra pessoa, o owner a torna owner e depois sai).
- **Estados:**
  - "Usuário não encontrado", com a dica de que a pessoa precisa criar uma conta primeiro;
  - "Usuário já é membro do workspace".

### T15. Configurações do workspace — `/workspaces/:workspaceId/settings`

- **Objetivo:** gerenciar o workspace.
- **Quem acessa:** só owner. Para os outros papéis, o acesso fica escondido (área inteira, seção 1).
- **Ações:**
  - renomear (1 a 120 caracteres);
  - **excluir o workspace**.
- **Regras:**
  - excluir é **definitivo** e leva todas as páginas, versões e links;
  - quem estiver com páginas abertas é desconectado;
  - a confirmação deve ser forte: a pessoa digita o nome do workspace;
  - depois, vai para outro workspace ou para T3.

### T16. Perfil — `/profile`

- **Objetivo:** gerenciar a própria conta.
- **Quem acessa:** usuário logado.
- **Ações:**
  - **editar nome e email.** Erro: "Email já cadastrado". Trocar o email **não** encerra sessões; o próximo login já usa o email novo;
  - **trocar a senha**, informando a atual e a nova. Erro: "Senha atual incorreta";
  - **sair** deste dispositivo;
  - **excluir a conta.**
- **Regras:**
  - **trocar a senha encerra todas as sessões, inclusive a atual.** Avise antes de confirmar; depois, a pessoa vai para T2;
  - **excluir a conta:** um workspace **nunca fica sem owner**. Antes de confirmar, o fluxo mostra o que acontece com cada workspace em que a pessoa é owner (o back-end devolve essa lista):
    - **ela é a única integrante:** o workspace é excluído junto, com todas as páginas. A lista mostra quais;
    - **ela é a única owner e há outros membros:** ela precisa **escolher quem vira owner**, entre os membros daquele workspace. Sem escolher para todos, não dá para excluir;
    - **há outro owner:** nada a decidir; ela só sai.
  - Quem criou o workspace não importa mais: o que conta é ser owner hoje.
  - Feitas as escolhas, a confirmação pede que a pessoa digite **EXCLUIR**. Não peça a senha: o back-end não a confere nessa ação, e pedir daria uma falsa sensação de segurança.
  - Erros possíveis ao confirmar, se algo mudou enquanto a pessoa decidia (alguém entrou ou saiu do workspace):
    - "Escolha um novo owner antes de excluir a conta: <workspaces>";
    - "O novo owner de <workspace> precisa ser membro do workspace".
    - Nos dois casos, a lista é atualizada e a pessoa escolhe de novo.

### T17. Telas de sistema

| Tela | Quando aparece | O que comunica |
|---|---|---|
| **Não encontrado** | Página ou workspace que não existe, ou ao qual a pessoa não tem acesso (o back-end não distingue os dois casos) | Não encontramos isto; voltar ao início |
| **Sem acesso** | A pessoa foi removida do workspace enquanto usava (seção 3.2) | Você não tem mais acesso; voltar |
| **Página excluída** | O workspace foi excluído enquanto a página estava aberta | Esta página foi excluída; voltar |
| **Sessão expirada** | A renovação automática da sessão falhou | Vai para T2 com o aviso |
| **Erro inesperado** | Falha do servidor | Algo deu errado; tentar de novo |

---

## 3. Estados que precisam de desenho

### 3.1 Gerais
- Carregamento da árvore, da página e das listas.
- Estados vazios: workspace sem páginas, lixeira vazia, página sem versões, nenhum link.
- Confirmação de sucesso e aviso de erro depois das ações.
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
| Senha | 6 a 72 caracteres e no máximo 72 bytes: acentos e emojis ocupam mais de um byte, então uma senha com eles pode passar do limite antes dos 72 caracteres. **Não mostre contador**, nem de bytes nem de caracteres: quase ninguém chega perto. A orientação fixa é "De 6 a 72 caracteres"; passando do limite, a mensagem própria é "A senha pode ter até 72 caracteres (acentos e emojis contam mais)" |
| Nome do workspace | 1 a 120 caracteres |
| Título da página | 1 a 255 caracteres (padrão "Sem título") |
| Ícone da página | um emoji (até 32 caracteres) ou nenhum |
| Validade do link | opcional; precisa estar no futuro ("A data de expiração precisa estar no futuro") |

---

## 5. Fora do escopo (não desenhar)

Busca, comentários, notificações, menções, upload de imagens ou arquivos, templates, favoritos, convite por email para quem não tem conta, transferir propriedade num passo só, esvaziar a lixeira e salvar versão manualmente. Nenhuma dessas funções existe no back-end.

---

## 6. Entregáveis

1. **Fluxos:** cadastro e login → criar o primeiro workspace → criar a primeira página → adicionar membro → compartilhar por link.
2. **Telas:** T1 a T17 da seção 2, em desktop e celular. O layout, a composição e a forma de cada uma (página, modal, painel…) são decisão sua.
3. **Estados:** os da seção 3 e os listados em cada tela.
4. **Sistema de design:** componentes, tokens e temas definidos por você. Requisitos que vêm do produto:
   - tema claro e escuro;
   - as cores das pessoas na presença e nos cursores precisam ser bem distintas entre si e legíveis nos dois temas.
