---
description: Implementa uma tarefa de uma spec, com teste primeiro
argument-hint: <spec e tarefa, ex.: 001 T7>
---
Tarefa: $ARGUMENTS

1. Leia os três arquivos da spec e localize a tarefa. Se ela depende de outra ainda aberta, avise e pare.
2. Escreva o teste que comprova o critério de aceite, com o ID do requisito no nome. Rode e confirme que falha pelo motivo certo.
3. Implemente o mínimo para passar, seguindo as regras do `CLAUDE.md`.
4. Rode `npm run check`. Se a tarefa toca em `src/rag/`, rode também `npm run test:integration`.
5. Se toca em prompt ou busca, rode `npm run eval` e compare com `docs/AVALIACAO.md`.
6. Marque a tarefa em `tarefas.md` e registre em `docs/ia/HISTORICO.md` o que foi pedido, o que a IA errou e o que foi corrigido.
