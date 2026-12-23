---
name: criar-runbook
description: Cria ou revisa documentos da base de conhecimento (runbook, postmortem, ficha de serviço ou política) no formato que a ingestão e a busca vetorial esperam. Use quando alguém pedir para documentar um procedimento, registrar um incidente ou adicionar conhecimento ao copiloto.
---
# Criar documento da base de conhecimento

Cada seção `##` vira um trecho independente no Weaviate. Um trecho bom responde a uma pergunta sozinho.

## Formato

```markdown
---
id: rb-nome-curto
tipo: runbook
titulo: Título descritivo com os termos que alguém digitaria no alerta
servicos: [checkout-api]
---

## Sintomas
## Diagnóstico
## Correção
## Quando escalar
```

- `tipo` e pasta: `runbook` em `knowledge/runbooks`, `postmortem` em `knowledge/postmortems`, `servico` em `knowledge/servicos`, `politica` em `knowledge/politicas`.
- `servicos` só aceita nomes que tenham ficha em `knowledge/servicos`.
- Postmortem usa as seções Resumo, Causa raiz, Solução e Prevenção.

## Regras de escrita

1. Inclua a mensagem de erro literal em Sintomas: a busca por palavra-chave depende dela.
2. Escreva os comandos completos. O copiloto sinaliza como não verificado qualquer comando que não esteja literalmente na base.
3. Não use "como dito acima": o trecho é lido fora do documento.
4. Mantenha cada seção abaixo de 1.200 caracteres.
5. Sem senha, token ou dado pessoal.

## Ao terminar

Rode `npm run ingest` e confirme que uma pergunta natural encontra o documento em `GET /api/conhecimento/busca?q=...`. Depois acrescente um caso em `evals/casos.ts`.
