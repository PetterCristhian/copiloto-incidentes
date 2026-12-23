---
name: avaliar-rag
description: Mede e ajusta a qualidade da busca vetorial e da triagem do copiloto. Use quando a busca trouxer trechos errados, ao trocar o modelo de embeddings, mudar a divisão de documentos ou calibrar a similaridade mínima.
---
# Avaliar a busca

1. Rode `npm run eval` e guarde o resultado antes de mudar qualquer coisa.
2. Leia os casos que falharam e classifique a causa:
   - **Documento certo ausente**: falta termo no documento ou a seção mistura assuntos.
   - **Documento certo abaixo do corte**: similaridade mínima alta demais.
   - **Caso sem resposta trouxe evidência**: similaridade mínima baixa demais.
3. Mude uma coisa por vez e rode de novo.
4. A similaridade mínima depende do modelo de embeddings. Escolha um valor entre a maior similaridade dos casos sem resposta e a menor dos casos com resposta. Se as faixas se cruzam, diga isso em vez de forçar um número.
5. Não ajuste o caso para fazer o teste passar.
