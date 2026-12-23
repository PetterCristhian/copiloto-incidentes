---
id: rb-busca-elasticsearch
tipo: runbook
titulo: Busca de produtos sem resultado ou desatualizada no Elasticsearch
servicos: [catalogo-api]
---

## Sintomas
Busca da loja vazia ou com preços antigos. Erro `cluster_block_exception` ou `index read-only / allow delete (api)` no job indexar-produtos.

## Diagnóstico
Veja a saúde do cluster: `curl localhost:9200/_cluster/health?pretty`. Veja o disco: `curl localhost:9200/_cat/allocation?v`. Acima de 95% de disco, o Elasticsearch bloqueia a escrita nos índices.

## Correção
1. Libere disco removendo índices de log antigos, com aprovação. 2. Remova o bloqueio: `curl -X PUT localhost:9200/produtos/_settings -H 'Content-Type: application/json' -d '{"index.blocks.read_only_allow_delete": null}'`. 3. Rode a indexação: `kubectl create job --from=cronjob/indexar-produtos indexar-manual`.

## Quando escalar
Chame o time de Vitrine se a busca continuar vazia depois da reindexação.
