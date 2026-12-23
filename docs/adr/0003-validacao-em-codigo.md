# 0003: Regras de segurança em código

**Contexto.** O prompt pede para citar fontes e marcar risco, mas o modelo pode errar ou ser induzido por um texto malicioso. Na primeira execução real, ele classificou o encerramento de conexões do banco como risco baixo.

**Decisão.** Fontes, risco mínimo, exigência de aprovação e conferência de comandos são funções puras em `src/domain/validacao.ts` e `src/domain/comandos.ts`, aplicadas depois do modelo.

**Consequências.** As garantias valem para qualquer modelo e são testadas sem IA. A lista de comandos destrutivos nunca será completa: uma auditoria achou dezenas de formas que escapavam. Por isso o padrão é desconfiar. Só o que está na lista de leitura pode ter risco baixo, ao custo de marcar como médio alguns comandos inofensivos.
