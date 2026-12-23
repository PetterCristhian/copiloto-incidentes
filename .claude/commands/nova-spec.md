---
description: Cria a spec de uma funcionalidade (requisitos, design e tarefas) antes de qualquer código
argument-hint: <descrição da funcionalidade>
---
Funcionalidade: $ARGUMENTS

1. Leia `specs/README.md`, as specs existentes e o `CLAUDE.md`.
2. Se a descrição contradiz ou repete um requisito existente, aponte isso e pare.
3. Crie `specs/NNN-<slug>/` com o próximo número livre e três arquivos:
   - `requisitos.md`: problema e tabela de requisitos. Continue a numeração `RF-xx`/`RNF-xx` global. Todo critério de aceite precisa ser verificável por um teste.
   - `design.md`: contratos, decisões com o motivo e riscos.
   - `tarefas.md`: lista de tarefas pequenas, cada uma citando os requisitos que atende.
4. Acrescente a linha na tabela de `specs/README.md`.
5. Não escreva código. Termine listando as dúvidas que mudariam o design e peça aprovação.
