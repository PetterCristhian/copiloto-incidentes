# 002: Aprendizado contínuo — design

`POST /api/analises/:id/encerramento` recebe `{ causaRaiz, solucao, prevencao }`.

1. Os campos passam pelo mesmo mascaramento do relato (RNF-01).
2. O serviço monta um documento `postmortem` com o ID `aprendido-<id da análise>` e indexa no Weaviate.
3. Só depois da indexação a análise é marcada como encerrada. Se o Weaviate falhar, o usuário pode tentar de novo, e o ID fixo evita duplicação.

Cada trecho guarda a `origem`: `arquivo` ou `aplicacao`. A ingestão remove trechos órfãos apenas da origem `arquivo` (RF-13).

O título e o texto do postmortem são o que as pessoas escreveram, sem reescrita por IA: a base não deve aprender com a saída do próprio modelo.
