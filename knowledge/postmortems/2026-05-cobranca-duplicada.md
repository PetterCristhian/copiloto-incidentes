---
id: pm-2026-05-cobranca-duplicada
tipo: postmortem
titulo: Cobrança duplicada após limpeza do cache de pagamentos (maio de 2026)
servicos: [pagamentos-api]
---

## Resumo
Em 04/05/2026, 312 clientes foram cobrados duas vezes. Severidade SEV1.

## Causa raiz
O Redis cache-pagamentos ficou sem memória e a equipe executou uma limpeza total. As chaves de idempotência foram apagadas e as novas tentativas automáticas geraram uma segunda cobrança.

## Solução
Reprocessamento suspenso, estorno das 312 cobranças em 24 horas e recriação das chaves a partir do banco.

## Prevenção
Chaves de idempotência passaram a ser gravadas também no PostgreSQL. O comando de limpeza foi bloqueado no cache-pagamentos.
