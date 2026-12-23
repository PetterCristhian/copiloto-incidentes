# 0002: Weaviate com busca híbrida e corte por similaridade

**Contexto.** Alertas trazem mensagens literais (`invalid signature`), em que palavra-chave funciona bem, e relatos de clientes, em que o significado importa mais. A pontuação da busca híbrida é relativa ao próprio resultado: o primeiro parece bom mesmo quando nada é relevante.

**Decisão.** A híbrida (peso 0,6 para o vetor) ordena. Uma busca vetorial paralela fornece a similaridade de cosseno, usada no corte. Com bge-m3, a maior similaridade foi de 0,585 ou mais nos casos com resposta e de 0,513 ou menos nos sem resposta; o corte ficou em 0,55.

**Consequências.** O sistema consegue dizer "não sei". São duas consultas ao banco por busca, com um só cálculo de embedding. O corte depende do modelo e precisa ser recalibrado na troca. A margem é estreita e foi medida em poucos casos.
