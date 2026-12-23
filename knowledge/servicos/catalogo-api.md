---
id: sv-catalogo-api
tipo: servico
titulo: Serviço catalogo-api
servicos: [catalogo-api]
---

## Visão geral
O catalogo-api atende a busca e as páginas de produto. Time responsável: Vitrine. Criticidade: alta. Sem ele o cliente não navega, mas quem já tem carrinho consegue comprar.

## Dependências
Lê do Elasticsearch `produtos` e usa o Redis `cache-catalogo` com expiração de 5 minutos. A indexação é feita pelo job `indexar-produtos`, a cada 10 minutos.
