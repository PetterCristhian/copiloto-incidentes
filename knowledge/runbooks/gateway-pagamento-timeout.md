---
id: rb-gateway-pagamento-timeout
tipo: runbook
titulo: Lentidão ou indisponibilidade do gateway de pagamento PagaFácil
servicos: [pagamentos-api, checkout-api]
---

## Sintomas
Erros `GatewayTimeoutException` ou `circuit breaker is open` no pagamentos-api. Clientes veem "não foi possível processar o pagamento". A taxa de aprovação cai, enquanto Pix pode continuar funcionando.

## Diagnóstico
Compare a latência do gateway com a dos outros serviços no painel Pagamentos. Teste a conectividade: `curl -m 10 https://api.pagafacil.example/status`. Se o status responde e só há erro 401, a credencial expirou. Se não responde, o problema é do fornecedor.

## Correção
1. Ative o gateway reserva: `kubectl set env deployment/pagamentos-api GATEWAY_ATIVO=reserva`. 2. Se o gateway reserva não estiver disponível, deixe apenas Pix ativo: `kubectl set env deployment/pagamentos-api CARTAO_HABILITADO=false`. 3. Não reprocesse pagamentos manualmente antes de conferir as chaves de idempotência, sob risco de cobrança duplicada.

## Quando escalar
Abra chamado com a PagaFácil imediatamente em SEV1 e avise o time Financeiro.
