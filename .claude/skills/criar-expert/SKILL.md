---
name: criar-expert
description: Adiciona ou altera um agente expert do copiloto (LangChain.js) com prompt, esquema Zod, nó no grafo e testes. Use quando a tarefa envolver criar um novo especialista, mudar o prompt de um existente ou dar uma ferramenta a um agente.
---
# Criar um expert

Antes: um expert novo se justifica quando tem entrada, saída e critério de qualidade próprios. Se só muda o tom, ajuste um prompt existente.

1. **Esquema** em `src/domain/esquemas.ts`. Todos os campos obrigatórios (use `nullable`, não `optional`: a saída estrita da OpenAI exige). O `describe` de cada campo é parte do prompt.
2. **Prompt** em `src/agents/prompts/<nome>.md`: papel, regras e o que fazer quando falta informação. Use exemplos sem assunto: modelos pequenos copiam o conteúdo do exemplo para a resposta.
3. **Expert** em `src/agents/<nome>.ts`, usando `criarExpert`. Conteúdo externo entra por `comoDados()`, que o delimita como dado.
4. **Regras de segurança** em `src/domain/validacao.ts`, não no prompt. Marcação nova em `comoDados` entra na lista `MARCACOES`.
5. **Nó** em `src/orchestration/grafo.ts`, e o título da etapa em `src/web/app.js`. Rastro e métricas são automáticos, pelos eventos do LangGraph.
6. **Testes** com `ModeloRoteirizado`: caminho feliz, resposta inválida e o desvio do grafo.
7. Rode `npm run check` e `npm run eval`.
