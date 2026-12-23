---
id: rb-redis-memoria
tipo: runbook
titulo: Redis sem memória
servicos: [auth-api, catalogo-api, pagamentos-api]
---

## Sintomas
Erro `OOM command not allowed when used memory > 'maxmemory'`. Usuários deslogados sem motivo, páginas lentas ou falha ao gravar chaves de idempotência.

## Diagnóstico
Veja o uso de memória: `redis-cli INFO memory`. Procure chaves grandes: `redis-cli --bigkeys`. Confira se há chaves sem expiração comparando `keys` e `expires` em `redis-cli INFO keyspace`.

## Correção
1. No cache-catalogo, ative o descarte de chaves antigas: `redis-cli CONFIG SET maxmemory-policy allkeys-lru`. 2. No cache-sessoes e no cache-pagamentos, aumente a memória; não descarte chaves, pois isso desloga usuários ou permite cobrança duplicada. 3. `redis-cli FLUSHALL` apaga tudo, só é aceitável no cache-catalogo e exige aprovação de uma segunda pessoa.

## Quando escalar
Chame o time de Plataforma se o uso voltar a crescer em menos de 1 hora depois da correção.
