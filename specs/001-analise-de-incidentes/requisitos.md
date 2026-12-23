# 001: Análise de incidentes — requisitos

## Problema

Quando um sistema cai, quem está de plantão perde os primeiros minutos procurando o runbook certo, lembrando se aquilo já aconteceu e escrevendo mensagens para as outras áreas. A informação existe, mas está espalhada em runbooks, postmortems e políticas.

## Usuário

Pessoa desenvolvedora ou de operações em plantão, que recebe um alerta e precisa agir.

## Requisitos funcionais

| ID | Requisito | Critério de aceite |
| --- | --- | --- |
| RF-01 | Receber o relato do incidente em texto livre | Relatos com menos de 15 ou mais de 8.000 caracteres são recusados com erro 400 e mensagem clara |
| RF-02 | Classificar o incidente | A triagem devolve severidade (SEV1 a SEV4), serviços afetados que existem no catálogo e sintomas |
| RF-03 | Buscar evidências na base de conhecimento | A busca combina vetor e palavra-chave no Weaviate e descarta trechos abaixo da similaridade mínima |
| RF-04 | Diagnosticar com fontes | Cada hipótese cita as evidências usadas; apoiada em incidente anterior, tem no máximo confiança média e gera aviso; o agente pode fazer buscas adicionais por conta própria |
| RF-05 | Admitir quando não sabe | Sem evidência suficiente, o sistema não inventa diagnóstico: informa a lacuna e recomenda escalar |
| RF-06 | Propor plano de ação | Passos ordenados com risco, comando (se houver) e fontes |
| RF-07 | Validar a saída em código | Citações inexistentes são removidas; comando destrutivo exige aprovação humana; só comando comprovadamente de leitura pode ter risco baixo; rollback isolado tem risco médio e dispensa aprovação, como diz a política de mudanças emergenciais; comando que não está nas fontes é sinalizado |
| RF-08 | Redigir a comunicação | Uma mensagem técnica e uma para áreas de negócio, sem jargão |
| RF-09 | Acompanhar o progresso | A interface mostra cada etapa enquanto a análise roda |
| RF-10 | Consultar o histórico | Análises ficam salvas e podem ser reabertas |

## Requisitos não funcionais

| ID | Requisito | Critério de aceite |
| --- | --- | --- |
| RNF-01 | Privacidade | Segredos e dados pessoais do relato, da busca direta e do encerramento são mascarados antes de ir para o modelo, o banco e os logs |
| RNF-02 | Observabilidade | Cada análise tem um rastro com duração e tokens por etapa; métricas em formato Prometheus; logs em JSON com o ID da análise |
| RNF-03 | Troca de provedor | OpenAI ou Ollama por variável de ambiente, sem mudar código |
| RNF-04 | Testabilidade | Os testes de unidade rodam sem rede, sem chave e sem Docker |
| RNF-05 | Limite de tempo | A análise é cancelada ao exceder o tempo configurado ou quando o cliente desconecta |

## Fora do escopo

Executar comandos na infraestrutura, autenticação de usuários, vários clientes na mesma instalação e integração com ferramentas de alerta.
