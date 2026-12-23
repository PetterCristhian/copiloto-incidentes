# 002: Aprendizado contínuo — requisitos

## Problema

O conhecimento gerado ao resolver um incidente se perde quando o postmortem não é escrito ou não chega à base de busca.

| ID | Requisito | Critério de aceite |
| --- | --- | --- |
| RF-11 | Encerrar uma análise informando causa raiz, solução e prevenção | Os três campos são obrigatórios; análise inexistente devolve 404; encerrar duas vezes, mesmo ao mesmo tempo, devolve 409 |
| RF-12 | Transformar o encerramento em postmortem pesquisável | Logo após encerrar, uma busca pelo mesmo problema encontra o novo postmortem |
| RF-13 | Preservar o que foi aprendido | Reprocessar a pasta `knowledge/` não apaga postmortems criados pela aplicação |
