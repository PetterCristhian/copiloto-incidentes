---
id: rb-pod-oomkilled
tipo: runbook
titulo: Pods reiniciando por falta de memória (OOMKilled)
servicos: [checkout-api, catalogo-api, pagamentos-api, auth-api, estoque-worker, notificacoes-worker]
---

## Sintomas
Pods em `CrashLoopBackOff` com motivo `OOMKilled` e código de saída 137. Erros 502 e 503 em picos curtos, sempre que uma instância reinicia.

## Diagnóstico
Confirme o motivo: `kubectl describe pod -l app=<servico>`. Observe a memória: `kubectl top pods`. Crescimento contínuo indica vazamento; pico repentino indica carga ou uma requisição que lê dados demais.

## Correção
1. Se começou após um deploy, volte a versão: `kubectl rollout undo deployment/<servico>`. 2. Alívio temporário: aumente o limite com `kubectl set resources deployment/<servico> --limits=memory=1Gi`. 3. Colete um heap dump antes de reiniciar, para achar o vazamento.

## Quando escalar
Chame o time dono do serviço se o consumo voltar a subir com o novo limite.
