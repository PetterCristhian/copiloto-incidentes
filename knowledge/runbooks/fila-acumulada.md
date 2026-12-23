---
id: rb-fila-acumulada
tipo: runbook
titulo: Fila acumulada no RabbitMQ
servicos: [estoque-worker, notificacoes-worker]
---

## Sintomas
Alerta de profundidade de fila, pedidos sem baixa de estoque ou e-mails atrasados. O consumidor aparece ativo, mas a quantidade de mensagens prontas só cresce.

## Diagnóstico
Liste as filas: `rabbitmqctl list_queues name messages_ready messages_unacknowledged consumers`. Zero consumidores indica worker parado. Muitas mensagens não confirmadas indicam worker travado. Mensagem que volta sempre ao início da fila é uma mensagem envenenada: procure o mesmo ID repetido no log.

## Correção
1. Worker parado ou travado: `kubectl rollout restart deployment/estoque-worker`. 2. Volume alto: `kubectl scale deployment/estoque-worker --replicas=6`. 3. Mensagem envenenada: confirme que ela foi para a fila `pedidos-criados.dlq` e corrija o dado antes de reenviar. Nunca use `rabbitmqctl purge_queue` na fila de pedidos, porque apaga pedidos reais.

## Quando escalar
Avise o time de Logística se o atraso passar de 30 minutos, pelo risco de venda sem estoque.
