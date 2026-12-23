# Specs

O projeto segue spec-driven development: nenhuma funcionalidade começa pelo código.

1. **Requisitos** (`requisitos.md`): o que o sistema faz, com critérios de aceite numerados (`RF-xx`, `RNF-xx`).
2. **Design** (`design.md`): como faz, com contratos, decisões e riscos.
3. **Tarefas** (`tarefas.md`): passos pequenos, cada um ligado a requisitos.
4. **Código e testes**: o nome do teste cita o requisito que ele comprova, por exemplo `RF-05: ...`.

Se o código precisar divergir da spec, a spec muda primeiro. O comando `/nova-spec` cria uma pasta nesse formato.

| Spec | Assunto |
| --- | --- |
| [001](001-analise-de-incidentes/requisitos.md) | Análise de incidentes com agentes experts e RAG |
| [002](002-aprendizado-continuo/requisitos.md) | Encerramento do incidente e aprendizado contínuo |
