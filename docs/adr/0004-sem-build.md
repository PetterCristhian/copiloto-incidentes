# 0004: TypeScript sem etapa de build

**Contexto.** O Node 22.18 e superiores executam TypeScript removendo os tipos.

**Decisão.** Rodar `src/main.ts` direto, em desenvolvimento e no contêiner. O `tsc` só verifica tipos.

**Consequências.** Menos configuração, e a pilha de erros aponta para a linha real. Ficam proibidos `enum` e propriedades no construtor, o que o `erasableSyntaxOnly` garante.
