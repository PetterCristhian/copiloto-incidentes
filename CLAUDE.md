# Copiloto de Incidentes

Recebe o relato de um incidente, busca runbooks e postmortems no Weaviate e devolve severidade, diagnóstico, plano de ação e mensagens, com fontes. Trabalho de pós-graduação (Módulo 04). Todos os dados são fictícios.

## Comandos

| Comando | Uso |
| --- | --- |
| `docker compose up -d weaviate` | Sobe o banco vetorial |
| `npm run ingest` | Indexa `knowledge/` |
| `npm run dev` | API e interface em http://localhost:3000 |
| `npm run check` | Lint, formatação, tipos e testes de unidade |
| `npm run test:integration` | Testes com o Weaviate real |
| `npm run eval` | Avalia busca e triagem com casos conhecidos |

## Regras

- **Spec primeiro.** Mudança de comportamento começa em `specs/`. O nome do teste cita o requisito (`RF-07: ...`).
- **O modelo não valida a si mesmo.** Regras de segurança e citações ficam em código (`src/domain/validacao.ts` e `comandos.ts`), nunca só no prompt.
- **Dependências entram por parâmetro.** Experts, grafo e API recebem modelo e base de conhecimento prontos; só `src/composicao.ts` cria objetos reais.
- **Testes de unidade sem rede.** Use os dublês de `tests/fakes/`.
- **Relato só circula mascarado.** Aplique `mascararSegredos` antes de modelo, banco ou log.
- Código do domínio em português, sem etapa de build: o Node executa TypeScript direto. Por isso, imports com `.ts` e nada de `enum` ou propriedades no construtor.

## Estrutura

`config` ambiente · `domain` esquemas e regras puras · `rag` ingestão e busca · `llm` provedores · `agents` experts e prompts · `orchestration` grafo · `storage` SQLite · `observability` logs, métricas e rastro · `api` rotas · `web` interface
