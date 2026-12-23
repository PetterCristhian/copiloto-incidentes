# 001: Análise de incidentes — design

## Fluxo

```mermaid
flowchart TD
  R[Relato] --> M[Mascarar segredos]
  M --> T[Expert de triagem]
  T --> B[Buscar evidências no Weaviate]
  B -->|nenhuma acima do mínimo| S[Sem evidência: escalar]
  B -->|encontrou| D[Expert de diagnóstico]
  D <-->|ferramenta buscar_conhecimento| W[(Weaviate)]
  D --> P[Expert de remediação]
  P --> V[Validação em código]
  V -->|plano sem nenhuma fonte válida, uma vez| P
  V --> C[Expert de comunicação]
  S --> F[Análise salva]
  C --> F
```

O fluxo é um `StateGraph` do LangGraph. Cada nó recebe o estado e devolve só o que mudou.

## Experts

| Expert | Entrada | Saída | Por que é separado |
| --- | --- | --- | --- |
| Triagem | relato, catálogo, política de severidade | título, severidade, serviços, sintomas, consultas | Gera as consultas da busca; erro aqui afeta tudo, então precisa ser avaliado isoladamente |
| Diagnóstico | relato, triagem, evidências | hipóteses com confiança e fontes | Único com ferramenta: decide se precisa buscar mais |
| Remediação | diagnóstico, evidências | passos com risco, comando e fontes | Regras de segurança próprias |
| Comunicação | triagem, diagnóstico, plano | mensagem técnica e de negócio | Tom e público diferentes |

Todos usam saída estruturada validada por Zod. Os prompts ficam em `src/agents/prompts/*.md`.

## Busca (RF-03)

- Coleção `Conhecimento_<modelo>`: trocar o modelo de embeddings cria outra coleção, porque vetores de modelos diferentes não são comparáveis.
- Documentos divididos por seção `##`. O título do documento e da seção entram no texto do trecho, para que ele faça sentido sozinho.
- A pontuação da busca híbrida é relativa ao próprio resultado, então não serve para dizer "não encontrei". A ordenação vem da híbrida; o corte vem da similaridade de cosseno de uma busca vetorial feita em paralelo.
- Cada consulta da triagem gera uma lista; as listas são unidas por Reciprocal Rank Fusion.
- As evidências recebem rótulos (`E1`, `E2`...), que são o único formato de citação aceito.

## Validação em código (RF-07)

O modelo não é a autoridade sobre as próprias fontes. A validação é determinística:

1. Remove citações a rótulos que não existem. Hipótese sem fonte cai para confiança baixa; apoiada em incidente anterior, fica no máximo em média.
2. Comando com padrão destrutivo passa para risco alto e exige aprovação.
3. Só comando de uma lista de leitura pode ter risco baixo. O que não está na lista tem no mínimo risco médio, para que um comando esquecido na lista de destrutivos não passe como seguro.
   Exceção: rollback (`kubectl rollout undo`) sozinho tem sempre risco médio, sem aprovação, porque a política `pl-mudancas-emergenciais` o trata como primeira opção. Encadeado com outro comando, perde a exceção.
4. Comando que não aparece literalmente em um documento de `knowledge/` é marcado como não verificado. Postmortem criado por usuário não serve de prova.
5. As mesmas regras de citação e de ação destrutiva valem para os textos livres, inclusive as mensagens.
6. Passo sem fonte gera aviso.

## API

| Rota | Uso |
| --- | --- |
| `POST /api/analises` | Analisa e responde com o resultado final |
| `POST /api/analises/stream` | Igual, com progresso por Server-Sent Events |
| `GET /api/analises` e `/api/analises/:id` | Histórico |
| `GET /api/conhecimento/busca` | Busca direta na base |
| `GET /health`, `/health/ready`, `/metrics` | Operação |

## Riscos

| Risco | Tratamento |
| --- | --- |
| Instrução maliciosa no relato ou em um documento | Conteúdo externo vai delimitado como dado; nenhum agente executa comandos; validação em código |
| Modelo local pequeno erra o formato | Saída restrita por JSON Schema e validação Zod |
| Weaviate fora do ar | `/health/ready` responde 503 e a análise falha com 503 e mensagem clara |
