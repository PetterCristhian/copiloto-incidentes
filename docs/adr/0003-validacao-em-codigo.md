# 0003: Regras de segurança em código

**Contexto.** O prompt pede para citar fontes e marcar risco, mas o modelo pode errar ou ser induzido por um texto malicioso. Na primeira execução real, ele classificou o encerramento de conexões do banco como risco baixo.

**Decisão.** Fontes, risco mínimo, exigência de aprovação e conferência de comandos são funções puras em `src/domain/validacao.ts`, aplicadas depois do modelo.

**Consequências.** As garantias valem para qualquer modelo e são testadas sem IA. Os padrões de comando perigoso são uma lista e precisam crescer com o uso; por isso, todo comando fora da base também é sinalizado, mesmo que não pareça perigoso.
