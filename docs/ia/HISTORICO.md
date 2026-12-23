# Histórico de uso de IA

Ferramenta: Claude Code (modelo Claude Opus 5.6), em 23/12/2026. A IA escreveu specs, código, testes e documentos. As decisões de escopo foram do autor. O histórico de commits acompanha esta página.

## Decisões do autor

A IA analisou o ambiente (Docker ativo, Ollama com modelos locais, nenhuma chave de API) e apresentou opções:

| Pergunta | Opções | Escolha |
| --- | --- | --- |
| Qual problema resolver? | Copiloto de incidentes, atendimento de marketplace, assistente para corretora | Copiloto de incidentes |
| Qual provedor de IA? | OpenAI e Ollama, só OpenAI, só Ollama | OpenAI e Ollama, por variável de ambiente |
| Como versionar? | Um commit por etapa, sem commits | Um commit por etapa, só local |

## Pedido inicial

O enunciado do projeto foi colado sem instruções extras: aplicação completa com spec-driven development, skills, comandos e agentes customizados, agentes experts com LangChain.js e RAG com busca vetorial no Weaviate.

## Etapas

| Etapa | O que a IA fez | Como foi conferido |
| --- | --- | --- |
| Specs | Requisitos numerados, design e tarefas em `specs/` | Cada requisito tem critério testável |
| Customização | 2 comandos, 3 skills e 2 agentes em `.claude/` | O roteiro do agente auditor foi usado na auditoria abaixo |
| Biblioteca | Leu o código instalado do `@langchain/weaviate` antes de usar | Confirmou que a pontuação híbrida é relativa |
| Calibração | Mediu a similaridade em 12 relatos antes de fixar o corte | [ADR 0002](../adr/0002-busca-hibrida.md) |
| Implementação | RAG, experts, grafo, API e interface | Execução real com Ollama e Weaviate |
| Testes | Unidade com dublês e integração com Weaviate real | `npm run check` e `npm run test:integration` |
| Auditoria | Outro agente, sem ver a conversa, tentou quebrar o sistema | Cada achado virou teste |
| CI | Lint, tipos, unidade e integração com Weaviate no GitHub Actions | Passou na primeira execução |
| Avaliação | 12 casos com o modelo real | [AVALIACAO.md](../AVALIACAO.md) |

## O que a IA errou e como foi corrigido

Esta é a parte que mais mostra por que revisar o que é gerado.

**Vistos lendo a saída real, com os tipos e o lint já limpos**

| Problema | Correção |
| --- | --- |
| O diagnóstico atribuiu ao incidente atual um detalhe do postmortem de março ("validação de cupom"), com confiança alta | Primeiro, evidência marcada como incidente ANTERIOR e regra no prompt. Não bastou: o erro voltou em outra execução. Virou regra em código, com confiança máxima média e aviso |
| Rollback e encerramento de conexões do banco saíram como risco baixo | Risco mínimo calculado em código |
| Mensagem de negócio dizia "já estamos aplicando medidas" sem nada executado | Regra e exemplo no prompt |
| O modelo escrevia a palavra `"null"` no campo de comando, que aparecia como comando não verificado | Limpeza em código |
| Passos com ação no formato `verificar_status_certificado` | Regra no prompt. O primeiro exemplo usado citava o RabbitMQ e o modelo o copiou para um incidente de certificado; foi trocado por um formato sem assunto |

**Visto pelo autor na demonstração**

| Problema | Correção |
| --- | --- |
| O plano exigia aprovação para rollback, e a política da própria base diz que não precisa | O autor decidiu seguir a política; a exceção virou regra em código, só para rollback isolado |

**Vistos pelos testes**

| Problema | Correção |
| --- | --- |
| Argumento inválido da ferramenta derrubava a análise, porque o LangChain não preenche o `name` do erro | Comparação com `instanceof` |
| Regra do `curl` não reconhecia `-X DELETE`, porque a expressão consumia o espaço | Expressão corrigida, e a mesma falha corrigida em `git push -f` |

**Vistos pela auditoria independente (12 achados, todos reproduzidos)**

| Problema | Correção |
| --- | --- |
| Segredos como `SECRET_KEY=` e `redis://:senha@host` passavam sem máscara, e sintomas como `invalid token: signature` eram apagados | Regras reescritas, com testes dos dois lados |
| Dezenas de comandos destrutivos escapavam da lista | Regra invertida: só leitura comprovada pode ser risco baixo |
| Citações falsas e comandos em textos livres não eram conferidos | Mesma validação para todos os textos |
| O relato conseguia fechar o delimitador com `</rel</relato>ato>` | Troca do caractere em vez de remoção |
| Um encerramento podia "verificar" um comando malicioso e usava título escrito pelo modelo | Só documento revisado serve de prova; o título vem do relato |
| Dois encerramentos simultâneos deixavam base e histórico diferentes | Reserva do ID durante a operação |
| `POST /api/analises` continuava gastando tokens após a desconexão | Cancelamento nas duas rotas |
| A busca direta gravava o texto do usuário no log | Log só com a rota |
| Plano sem fonte não gerava aviso | Aviso por passo |
| Weaviate fora do ar no meio da análise virava erro genérico | Erro 503 com a causa |
| Expressão montada a partir da base podia travar o processo por quase 30 s | Limite de marcadores e de tamanho |

## Refatoração

| O que havia | O que mudou | Segurança |
| --- | --- | --- |
| `servidor.ts` e os arquivos de rotas importavam um ao outro | Contratos, validação e tradução de erros foram para `src/api/http.ts` | Commit `refactor:`, com os mesmos 107 testes antes e depois |
| A ferramenta do agente era definida duas vezes, uma delas fictícia | Uma definição só, criada por análise | Idem |
| `validacao.ts` misturava regras de comando e de citação | Classificação de comandos foi para `src/domain/comandos.ts` | Junto com a correção da auditoria |

## O que não foi verificado

- O provedor OpenAI: a troca é coberta por teste de montagem, mas nenhuma chamada real foi feita, por falta de chave.
- O desempenho com incidentes reais: base e casos são fictícios e foram escritos juntos.
