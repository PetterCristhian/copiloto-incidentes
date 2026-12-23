---
id: pm-2026-10-rotacao-jwt
tipo: postmortem
titulo: Clientes deslogados após troca de chaves JWT (outubro de 2026)
servicos: [auth-api, checkout-api]
---

## Resumo
Em 01/10/2026 clientes recém-logados receberam erro 401 por 35 minutos. Severidade SEV1.

## Causa raiz
A troca trimestral publicou a chave nova, mas o checkout-api guardava a lista de chaves em cache por 24 horas e rejeitou os tokens novos com `invalid signature`.

## Solução
Reinício do checkout-api para carregar a lista atualizada.

## Prevenção
Cache da lista reduzido para 10 minutos e nova consulta quando o `kid` é desconhecido.
