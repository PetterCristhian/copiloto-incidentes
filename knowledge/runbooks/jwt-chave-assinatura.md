---
id: rb-jwt-chave-assinatura
tipo: runbook
titulo: Falha de login por chave de assinatura JWT
servicos: [auth-api]
---

## Sintomas
Erro `invalid signature` ou `jwt signature verification failed` em vários serviços ao mesmo tempo, com respostas 401 para usuários que acabaram de fazer login. Costuma começar logo depois da troca trimestral de chaves.

## Diagnóstico
Compare o `kid` do token com as chaves publicadas: `curl https://auth.orvalia.example/.well-known/jwks.json`. Se o `kid` novo não aparece, a chave não foi publicada. Se aparece, os serviços estão com a lista antiga em cache.

## Correção
1. Chave não publicada: `kubectl rollout restart deployment/auth-api`. 2. Cache antigo: reinicie os serviços que respondem 401, começando pelo checkout-api: `kubectl rollout restart deployment/checkout-api`. 3. Mantenha a chave anterior publicada por 24 horas para não invalidar sessões ativas.

## Quando escalar
Chame Segurança se houver suspeita de que a chave privada vazou; nesse caso é SEV1.
