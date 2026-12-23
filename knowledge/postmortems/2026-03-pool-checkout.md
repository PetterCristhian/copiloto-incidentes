---
id: pm-2026-03-pool-checkout
tipo: postmortem
titulo: Checkout indisponível por conexões não liberadas (março de 2026)
servicos: [checkout-api]
---

## Resumo
Em 12/03/2026 o checkout-api respondeu 503 para 60% dos clientes durante 47 minutos. O problema começou 25 minutos depois do deploy da versão 4.12. Severidade SEV1.

## Causa raiz
A nova validação de cupom abria uma transação e, quando o cupom era inválido, retornava sem liberar a conexão. As conexões ficaram em `idle in transaction` até esgotar o pool de 20 por instância.

## Solução
Rollback para a versão 4.11 e encerramento das transações paradas. A primeira tentativa foi aumentar o pool, o que piorou a situação ao atingir o limite do banco.

## Prevenção
Liberação da conexão em bloco `finally`, `idle_in_transaction_session_timeout` de 30 segundos e alerta quando o pool passa de 80%.
