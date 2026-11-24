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
- O brief diz **o que** cada tela faz, não **como** ela fica. Layout, composição, componentes e visual são decididos pela skill de design do front. Não trate as rotas e os exemplos do brief como layout obrigatório.
- Não invente funções da seção 5 (busca, comentários, esvaziar lixeira, convite por email…). Elas não existem no back-end.
- Se o brief e o back-end divergirem, ou se faltar algo no brief para implementar uma tela, avise e pergunte antes de seguir.

## Back-end

Fica em [../collab-notes-app-backend](../collab-notes-app-backend). As regras e decisões estão no [CLAUDE.md](../collab-notes-app-backend/CLAUDE.md) dele, e a API está documentada no Swagger, em `/docs` com o back-end rodando. Pontos que afetam o front:

- **Autenticação:**
  - token de acesso JWT de 15 min no header `Authorization`;
  - refresh token de 30 dias em `POST /users/refresh`, que faz rotação: cada uso devolve um par novo, e o antigo deixa de valer;
  - trocar a senha derruba todas as sessões.
- **WebSockets:** o navegador não manda `Authorization` no WebSocket, então os dois canais usam um **ticket de 60 s** na query string. Peça um ticket novo a cada reconexão.
  - **Conteúdo da página:** `POST /collab/ticket` → `/collab/:pageId?ticket=`.
    - Yjs + `y-websocket`, com o fragmento XML `'document-store'` passado ao BlockNote.
    - Use o `y-indexeddb` para que edições feitas offline sobrevivam ao fechamento da aba.
  - **Eventos do workspace:** `POST /workspaces/:workspaceId/events/ticket` → `/workspaces/:workspaceId/events?ticket=`.
    - Mudanças na árvore, nos membros e no nome do workspace.
    - **Abra o canal antes de buscar a árvore.** Os eventos trazem o estado final, então um evento repetido não causa problema.
- **Códigos de fechamento dos WebSockets:**

| Código | Significado | O que o front faz |
|---|---|---|
| `4401` | Ticket inválido, papel mudou ou página arquivada/restaurada | Pede ticket novo e reconecta |
| `4403` | Perdeu o acesso (removido, conta excluída, link revogado ou expirado) | Não reconecta |
| `4404` | Página ou workspace apagado | Não reconecta |

- **Links públicos:** `POST /share/:token/ticket` devolve o ticket, o papel, o título e o ícone. O token só aparece uma vez, na criação do link.
- **Erros:** a API responde `{ message }` em português. Use essas mensagens.
  - "Não encontrado" (404) também significa "sem acesso".

## Comandos

```bash
npm run dev      # servidor de desenvolvimento
npm run build    # build de produção
npm run lint     # Biome
npm run format   # formata com o Biome
```

Antes de considerar uma tarefa concluída, rode `npm run lint` e `npm run build`.
