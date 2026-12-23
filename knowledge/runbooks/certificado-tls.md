---
id: rb-certificado-tls
tipo: runbook
titulo: Certificado TLS expirado
servicos: [checkout-api, catalogo-api, auth-api]
---

## Sintomas
Navegador mostra "sua conexão não é particular" e chamadas entre serviços falham com `certificate has expired`. Tudo para no mesmo horário, sem deploy.

## Diagnóstico
Consulte a validade: `echo | openssl s_client -connect loja.orvalia.example:443 2>/dev/null | openssl x509 -noout -dates`. Veja o estado da renovação automática: `kubectl get certificate -A`.

## Correção
1. Force a renovação: `cmctl renew loja-tls -n producao`. 2. Se a validação de domínio falhar, confira o registro DNS usado pelo emissor. 3. Reinicie o ingress para carregar o novo certificado: `kubectl rollout restart deployment/ingress-nginx-controller -n ingress-nginx`.

## Quando escalar
Chame Plataforma se a emissão falhar duas vezes, pois o emissor limita a quantidade de tentativas.
