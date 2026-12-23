# Copiloto de Incidentes

Quem está de plantão cola um alerta ou um erro. O copiloto busca runbooks e incidentes parecidos em uma base vetorial e devolve severidade, causa provável, plano de ação e mensagens prontas, sempre com as fontes. Quando a base não tem resposta, ele diz isso e recomenda escalar.

Ao encerrar o incidente, a pessoa registra causa, solução e prevenção, e esse registro passa a ser encontrado nas próximas análises.

Trabalho da pós-graduação, Módulo 04: AI-Augmented Application Development. A empresa Orvalia, os serviços e os incidentes são fictícios.

## Como rodar

Requisitos: Node 22.18 ou superior, Docker e um provedor de IA (Ollama ou OpenAI).

**1. Dependências e configuração**

```powershell
npm install
```

```powershell
Copy-Item .env.example .env
```

**2. Provedor de IA**

Com Ollama, sem custo e sem chave (cerca de 4,5 GB de download):

```powershell
ollama pull qwen3.5:4b
```

```powershell
ollama pull bge-m3
```

Com OpenAI, edite o `.env`: `PROVEDOR=openai` e `OPENAI_API_KEY`.

**3. Banco vetorial, indexação e aplicação**

```powershell
docker compose up -d --wait weaviate
```

```powershell
npm run ingest
```

```powershell
npm run dev
```

Abra http://localhost:3000 e use um dos exemplos. O primeiro uso é mais lento, porque o Ollama carrega o modelo.

Para rodar também a aplicação em contêiner, depois da indexação: `docker compose --profile app up -d --build`.

## O que o enunciado pede e onde está

| Item | Onde |
| --- | --- |
| Funcionalidade real | Análise de incidentes e aprendizado com o encerramento |
| Spec-driven development | [specs/](specs/README.md), com requisitos citados nos nomes dos testes |
| Agentes experts com LangChain.js | [src/agents/](src/agents), orquestrados em [src/orchestration/grafo.ts](src/orchestration/grafo.ts) |
| RAG com busca vetorial no Weaviate | [src/rag/](src/rag) |
| Skills, comandos e agentes customizados | [.claude/](.claude) |
| Testes automatizados | [tests/](tests) e [evals/](evals) |
| Refatoração aplicada | [docs/ia/HISTORICO.md](docs/ia/HISTORICO.md#refatoração) e commits `refactor:` |
| Observabilidade | Rastro na interface, `/metrics`, `/health/ready` e logs em JSON |
| Documentação | [docs/ARQUITETURA.md](docs/ARQUITETURA.md), [docs/adr/](docs/adr), [docs/AVALIACAO.md](docs/AVALIACAO.md) |
| Histórico de uso de IA | [docs/ia/HISTORICO.md](docs/ia/HISTORICO.md) |

## Testes

| Comando | O que verifica | Precisa de |
| --- | --- | --- |
| `npm run check` | Lint, formatação, tipos e testes de unidade | Nada |
| `npm run test:integration` | Busca, filtros e reingestão no Weaviate real | Weaviate |
| `npm run eval` | Triagem e busca com o modelo real (cerca de 40 s) | Weaviate e IA |
| `npm run eval -- --completo` | Análise inteira nos 12 casos (alguns minutos) | Weaviate e IA |

## API

| Rota | Uso |
| --- | --- |
| `POST /api/analises` | `{ "relato": "..." }` devolve a análise |
| `POST /api/analises/stream` | Igual, com progresso por Server-Sent Events |
| `GET /api/analises`, `GET /api/analises/:id` | Histórico |
| `POST /api/analises/:id/encerramento` | `{ "causaRaiz", "solucao", "prevencao" }` ensina a base |
| `GET /api/conhecimento/busca?q=...&tipo=runbook` | Busca direta |
| `GET /health`, `/health/ready`, `/metrics` | Operação |

## Limites conhecidos

- Não há login. A aplicação escuta só em `127.0.0.1`; não a exponha na rede.
- O copiloto sugere, não executa. Nenhum comando roda na infraestrutura.
- A validação garante que a fonte citada existe, não que ela sustenta a frase. Leia a evidência antes de agir.
- O mascaramento de segredos usa padrões conhecidos e pode deixar passar formatos incomuns.
- Com OpenAI, a similaridade mínima (0,35) ainda não foi calibrada: rode `npm run eval` e ajuste `BUSCA_SIMILARIDADE_MINIMA`.
