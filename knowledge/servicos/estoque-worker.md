---
id: sv-estoque-worker
tipo: servico
titulo: Serviço estoque-worker
servicos: [estoque-worker]
---

## Visão geral
O estoque-worker consome a fila `pedidos-criados` no RabbitMQ e baixa o estoque. Time responsável: Logística. Criticidade: média. Atrasos curtos são tolerados; atrasos acima de 30 minutos podem gerar venda sem estoque.

## Dependências
RabbitMQ, com fila de mensagens mortas `pedidos-criados.dlq`, e PostgreSQL `estoque`.
