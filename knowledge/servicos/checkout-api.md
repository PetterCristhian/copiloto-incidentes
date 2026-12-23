---
id: sv-checkout-api
tipo: servico
titulo: Serviço checkout-api
servicos: [checkout-api]
---

## Visão geral
O checkout-api recebe o carrinho, calcula o total e cria o pedido. É a porta de entrada das vendas: se ele para, a loja não vende. Time responsável: Vendas. Criticidade: máxima.

## Dependências
Chama pagamentos-api para autorizar o pagamento e auth-api para validar a sessão. Grava no PostgreSQL `pedidos` com um pool de 20 conexões por instância. Publica eventos na fila `pedidos-criados`, consumida pelo estoque-worker.
