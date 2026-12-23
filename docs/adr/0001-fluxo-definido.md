# 0001: LangGraph com fluxo definido, em vez de agente livre

**Contexto.** Um único agente com todas as ferramentas poderia decidir sozinho a ordem das etapas.

**Decisão.** O grafo fixa a ordem, com dois desvios: sem evidência e plano sem fonte. Só o diagnóstico tem autonomia, limitada a 2 rodadas de busca.

**Consequências.** O custo e o tempo são previsíveis, cada etapa é testável e um modelo local de 4 bilhões de parâmetros dá conta. Em troca, um tipo novo de fluxo exige mudar o grafo.
