---
id: sv-auth-api
tipo: servico
titulo: Serviço auth-api
servicos: [auth-api]
---

## Visão geral
O auth-api faz login, emite tokens JWT e valida sessões. Time responsável: Plataforma. Criticidade: máxima, pois todos os serviços dependem dele.

## Dependências
Guarda sessões no Redis `cache-sessoes` e usuários no PostgreSQL `identidade`. As chaves de assinatura do JWT são trocadas a cada 90 dias.
