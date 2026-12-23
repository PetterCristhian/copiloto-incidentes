---
id: pl-mudancas-emergenciais
tipo: politica
titulo: Política de mudanças emergenciais em produção
servicos: []
---

## Aprovação de ações destrutivas
Apagar dados, limpar cache compartilhado, remover recursos do cluster ou descartar mensagens de fila exige aprovação de uma segunda pessoa, mesmo em SEV1. Registre quem aprovou no canal do incidente.

## Rollback
Voltar para a versão anterior não exige aprovação e deve ser a primeira opção quando o problema começou até 2 horas depois de um deploy.
