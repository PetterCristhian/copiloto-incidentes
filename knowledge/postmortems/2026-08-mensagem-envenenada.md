---
id: pm-2026-08-mensagem-envenenada
tipo: postmortem
titulo: Estoque parado por mensagem envenenada (agosto de 2026)
servicos: [estoque-worker]
---

## Resumo
Em 22/08/2026 a fila pedidos-criados acumulou 48 mil mensagens e o estoque ficou 2 horas desatualizado. Severidade SEV2.

## Causa raiz
Um pedido com quantidade nula fazia o estoque-worker falhar. Sem limite de tentativas, a mensagem voltava para o início da fila e bloqueava as seguintes.

## Solução
Mensagem movida para a fila de mensagens mortas e worker escalado para 6 réplicas até consumir o acúmulo.

## Prevenção
Limite de 5 tentativas antes da fila de mensagens mortas e validação da quantidade no checkout-api.
