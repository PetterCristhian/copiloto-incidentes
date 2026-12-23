# Avaliação

Gerado por `npm run eval -- --completo` em 2026-12-23, com qwen3.5:4b e bge-m3.

| Métrica | Resultado |
| --- | --- |
| Documento certo entre as evidências | 9/9 |
| Absteve-se quando a base não tem resposta | 3/3 |
| Severidade aceitável | 11/12 |
| Hipóteses com fonte válida | 11/11 |
| Passos do plano com fonte válida | 59/59 |
| Comandos que constam na base | 32/37 |

| Caso | Documentos recuperados | Busca | Severidade | Tempo |
| --- | --- | --- | --- | --- |
| pool-conexoes | pm-2026-03-pool-checkout, pm-2026-10-rotacao-jwt, rb-pool-conexoes-postgres | certa | SEV1 (certa) | 41.5 s |
| gateway | rb-gateway-pagamento-timeout, pm-2026-06-gateway-lento, pm-2026-03-pool-checkout | certa | SEV1 (certa) | 39.1 s |
| redis-sessoes | rb-redis-memoria, pm-2026-10-rotacao-jwt, rb-pod-oomkilled | certa | SEV1 (certa) | 42.8 s |
| fila-estoque | pm-2026-08-mensagem-envenenada, rb-fila-acumulada | certa | SEV2 (certa) | 43.2 s |
| jwt | rb-jwt-chave-assinatura, pm-2026-10-rotacao-jwt, rb-gateway-pagamento-timeout | certa | SEV1 (certa) | 41.5 s |
| certificado | pm-2026-03-pool-checkout, rb-certificado-tls | certa | SEV2 (**errada**) | 40.8 s |
| busca-vazia | rb-busca-elasticsearch | certa | SEV3 (certa) | 40.8 s |
| oomkilled | rb-pod-oomkilled, pm-2026-10-rotacao-jwt, pm-2026-03-pool-checkout | certa | SEV2 (certa) | 40.9 s |
| emails-atrasados | rb-fila-acumulada, pm-2026-06-gateway-lento, pm-2026-08-mensagem-envenenada | certa | SEV3 (certa) | 35.9 s |
| sem-resposta-impressora | nenhum | certa | SEV4 (certa) | 6.1 s |
| sem-resposta-vpn | nenhum | certa | SEV3 (certa) | 3.1 s |
| sem-resposta-ar | nenhum | certa | SEV4 (certa) | 12.4 s |

## Limites desta avaliação

- São 12 casos escritos junto com a base, então os números mostram que o fluxo funciona, não o desempenho em produção.
- A similaridade mínima foi escolhida com estes mesmos casos; não há um conjunto separado de teste.
- Fonte válida quer dizer que a citação existe, não que ela sustenta a afirmação. Isso exige leitura humana.
- O tempo inclui a espera na fila, porque 2 casos rodam ao mesmo tempo.
