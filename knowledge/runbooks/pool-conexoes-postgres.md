---
id: rb-pool-conexoes-postgres
tipo: runbook
titulo: Esgotamento do pool de conexões do PostgreSQL
servicos: [checkout-api, auth-api]
---

## Sintomas
Erros `remaining connection slots are reserved` ou `timeout exceeded when trying to connect`. Respostas 500 ou 503 intermitentes, latência subindo aos poucos e uso de CPU normal na aplicação.

## Diagnóstico
Conte as conexões por estado: `SELECT state, count(*) FROM pg_stat_activity GROUP BY state;`. Muitas conexões `idle in transaction` indicam transação aberta sem encerramento, em geral por código que não libera a conexão após um erro. Se quase todas estão `active`, procure consulta lenta com `SELECT pid, now() - query_start AS duracao, query FROM pg_stat_activity WHERE state = 'active' ORDER BY duracao DESC LIMIT 10;`.

## Correção
1. Se houve deploy nas últimas 2 horas, volte a versão: `kubectl rollout undo deployment/checkout-api`. 2. Encerre transações paradas há mais de 5 minutos: `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE state = 'idle in transaction' AND now() - state_change > interval '5 minutes';`. 3. Reinicie as instâncias aos poucos: `kubectl rollout restart deployment/checkout-api`. Não aumente o pool sem conferir o limite do banco.

## Quando escalar
Chame o time de Plataforma se o total de conexões não cair em 10 minutos ou se o banco recusar conexões administrativas.
