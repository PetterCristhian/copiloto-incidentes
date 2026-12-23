---
id: sv-pagamentos-api
tipo: servico
titulo: Serviço pagamentos-api
servicos: [pagamentos-api]
---

## Visão geral
O pagamentos-api autoriza e captura pagamentos com cartão e Pix. Time responsável: Financeiro. Criticidade: máxima.

## Dependências
Depende do gateway externo PagaFácil, com tempo limite de 10 segundos e circuit breaker. Usa o Redis `cache-pagamentos` para chaves de idempotência, que impedem cobrança duplicada.
