# Arquitetura

## Visão geral

```mermaid
flowchart LR
  UI[Interface web] -->|SSE| API[API Fastify]
  API --> AN[Analisador]
  AN --> G[Grafo LangGraph]
  G --> E[4 experts LangChain]
  E --> LLM[(Ollama ou OpenAI)]
  G --> R[Recuperação]
  E -->|ferramenta| R
  R --> W[(Weaviate)]
  AN --> DB[(SQLite)]
  API --> EN[Encerramento] --> W
  AN -.-> O[Rastro, métricas e logs]
```

O fluxo entre os experts está no [design da spec 001](../specs/001-analise-de-incidentes/design.md).

## Módulos

| Pasta | Responsabilidade | Conhece rede ou disco? |
| --- | --- | --- |
| `src/domain` | Esquemas, mascaramento e validação | Não: funções puras |
| `src/rag` | Leitura, divisão, indexação e busca | Só `weaviate.ts` e a leitura da pasta |
| `src/agents` | Experts e prompts | Não: recebem modelo e base prontos |
| `src/orchestration` | Grafo, execução e encerramento | Não |
| `src/observability` | Métricas e rastro via callbacks | Não |
| `src/llm` | Escolha do provedor | Sim |
| `src/storage` | Histórico | Sim |
| `src/api`, `src/web` | HTTP e interface | Sim |
| `src/composicao.ts` | Cria e liga tudo | Sim |

Os testes de unidade montam a aplicação inteira trocando apenas modelo e base por dublês (`tests/fakes/cenario.ts`).

## Uma análise, passo a passo

1. A API valida o tamanho e o serviço **mascara segredos**. Dali em diante só circula o texto mascarado.
2. O expert de **triagem** recebe o catálogo e a política de severidade. Serviço fora do catálogo é descartado em código.
3. A **busca** usa o relato e as consultas da triagem. Para cada uma, o Weaviate responde duas vezes: a híbrida (vetor + palavra-chave) dá a ordem e a vetorial dá a similaridade absoluta, usada no corte.
4. As listas são unidas por Reciprocal Rank Fusion. Os 3 melhores documentos entram **completos**, porque o relato se parece com "Sintomas", mas quem resolve é "Correção".
5. Sem evidência, o fluxo termina com texto fixo recomendando escalar.
6. O expert de **diagnóstico** decide se precisa buscar mais (até 2 rodadas) e então formula hipóteses com fontes.
7. O expert de **remediação** monta o plano. A **validação em código** confere fontes, risco e comandos; se nenhum passo tiver fonte válida, pede um novo plano uma vez.
8. O expert de **comunicação** escreve as mensagens e a análise é salva com o rastro.

## Observabilidade

| Pergunta | Onde responder |
| --- | --- |
| Por que esta análise demorou? | Rastro na interface: etapas, chamadas ao modelo, buscas e tokens |
| Qual expert consome mais? | `copiloto_llm_tokens_total` e `copiloto_llm_duracao_segundos` |
| O modelo está errando mais? | `copiloto_avisos_validacao_total` e `copiloto_analises_total{resultado="erro"}` |
| Falta conhecimento na base? | `copiloto_analises_total{resultado="sem_evidencia"}` e `copiloto_busca_similaridade` |
| O que houve em uma análise? | Logs em JSON, filtrando por `analiseId` |

A medição usa os eventos do LangGraph e os callbacks do LangChain, então experts e nós não têm código de instrumentação.

## Segurança

- Relato e documentos entram no prompt delimitados como dados, e o fechamento da marcação é removido do conteúdo.
- O modelo não tem ferramenta que altere nada: a única que existe lê a base.
- Risco, aprovação e fontes são recalculados em código depois do modelo.
- A interface insere texto como nó de texto, nunca como HTML, e a política de conteúdo bloqueia scripts externos.
- Erro inesperado vai para o log; o usuário recebe uma mensagem genérica.

## Decisões

- [0001: LangGraph com fluxo definido, em vez de agente livre](adr/0001-fluxo-definido.md)
- [0002: Weaviate com busca híbrida e corte por similaridade](adr/0002-busca-hibrida.md)
- [0003: Regras de segurança em código](adr/0003-validacao-em-codigo.md)
- [0004: TypeScript sem etapa de build](adr/0004-sem-build.md)
