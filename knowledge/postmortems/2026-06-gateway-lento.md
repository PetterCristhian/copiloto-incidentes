---
id: pm-2026-06-gateway-lento
tipo: postmortem
titulo: Pagamentos com cartão falhando por lentidão da PagaFácil (junho de 2026)
servicos: [pagamentos-api, checkout-api]
---

## Resumo
Em 18/06/2026 os pagamentos com cartão falharam por 1 hora e 10 minutos. O Pix continuou funcionando. Severidade SEV1.

## Causa raiz
O gateway passou a responder em mais de 30 segundos. Com tempo limite de 60 segundos na época, as threads do pagamentos-api ficaram ocupadas e o serviço inteiro travou.

## Solução
Mudança para o gateway reserva com a variável `GATEWAY_ATIVO=reserva`. A taxa de aprovação voltou ao normal em 6 minutos.

## Prevenção
Tempo limite reduzido para 10 segundos e circuit breaker com troca automática em estudo.
