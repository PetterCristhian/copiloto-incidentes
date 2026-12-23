---
id: sv-notificacoes-worker
tipo: servico
titulo: Serviço notificacoes-worker
servicos: [notificacoes-worker]
---

## Visão geral
O notificacoes-worker envia e-mails e mensagens de confirmação de pedido. Time responsável: Relacionamento. Criticidade: baixa. A falha não impede a venda.

## Dependências
Consome a fila `notificacoes` no RabbitMQ e usa o provedor externo EnviaMais, com limite de 100 mensagens por segundo.
