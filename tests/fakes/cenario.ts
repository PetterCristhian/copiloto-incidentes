import { pino } from "pino";
import { criarExperts } from "../../src/agents/experts.ts";
import { criarServidor } from "../../src/api/servidor.ts";
import type { Diagnostico, PlanoProposto, Triagem } from "../../src/domain/esquemas.ts";
import { criarMetricas } from "../../src/observability/metricas.ts";
import { criarAnalisador } from "../../src/orchestration/analisador.ts";
import { criarEncerrador } from "../../src/orchestration/encerramento.ts";
import { criarGrafo } from "../../src/orchestration/grafo.ts";
import type { Documento } from "../../src/rag/documentos.ts";
import { RepositorioDeAnalises } from "../../src/storage/repositorio.ts";
import { BaseEmMemoria } from "./base.ts";
import { ModeloRoteirizado, type Roteiro } from "./modelo.ts";

export const RELATO = "Checkout com erro 503 e esgotamento de conexões desde as 14h";

export const RUNBOOK: Documento = {
  id: "rb-pool",
  tipo: "runbook",
  titulo: "Esgotamento do pool",
  servicos: ["checkout-api"],
  corpo:
    "## Sintomas\nEsgotamento de conexões e erro 503.\n\n## Correção\nVolte a versão: `kubectl rollout undo deployment/checkout-api`.",
};
export const OUTRO_RUNBOOK: Documento = {
  id: "rb-certificado",
  tipo: "runbook",
  titulo: "Certificado vencido",
  servicos: ["auth-api"],
  corpo: "## Sintomas\nNavegador recusa o certificado.",
};

export const TRIAGEM: Triagem = {
  titulo: "Checkout fora do ar",
  justificativa: "Vendas paradas",
  severidade: "SEV1",
  servicos: ["checkout-api", "servico-inventado"],
  sintomas: ["erro 503"],
  consultas: ["esgotamento de conexões"],
};
export const DIAGNOSTICO: Diagnostico = {
  resumo: "Pool esgotado.",
  hipoteses: [
    { descricao: "Conexões presas", confianca: "alta", comoConfirmar: "Contar", fontes: ["E1"] },
  ],
  lacunas: [],
};
export const PLANO: PlanoProposto = {
  passos: [
    {
      acao: "Voltar a versão",
      comando: "kubectl rollout undo deployment/checkout-api",
      risco: "baixo",
      fontes: ["E2"],
    },
  ],
  criterioDeSucesso: "Erros 503 cessam",
  quandoEscalar: "Após 10 minutos, Plataforma",
};
export const ROTEIRO: Roteiro = {
  triagem: TRIAGEM,
  investigação: "suficiente",
  diagnóstico: DIAGNOSTICO,
  remediação: PLANO,
  comunicação: { tecnica: "Mensagem técnica", negocio: "Mensagem de negócio" },
};

/** Aplicação completa com modelo e base falsos; só o banco (em memória) e a API são reais. */
export function montarCenario(
  roteiro: Roteiro = {},
  opcoes: { tempoLimiteMs?: number; demoraMs?: number } = {},
) {
  const modelo = new ModeloRoteirizado({ ...ROTEIRO, ...roteiro }, opcoes.demoraMs);
  const base = new BaseEmMemoria([RUNBOOK, OUTRO_RUNBOOK]);
  const experts = criarExperts({
    modelo,
    base,
    servicos: ["checkout-api", "auth-api"],
    politicas: { severidade: "SEV1: vendas paradas", comunicacao: "Sem jargão" },
  });
  const metricas = criarMetricas();
  const repositorio = new RepositorioDeAnalises(":memory:");
  const linhasDeLog: string[] = [];
  const log = pino({ level: "info" }, { write: (linha: string) => void linhasDeLog.push(linha) });
  const analisar = criarAnalisador({
    grafo: criarGrafo(experts, base),
    base,
    repositorio,
    metricas,
    log,
    tempoLimiteMs: opcoes.tempoLimiteMs ?? 10_000,
  });
  const encerrar = criarEncerrador(repositorio, base);
  const servidor = criarServidor({ analisar, encerrar, base, repositorio, metricas, log });
  return {
    modelo,
    base,
    experts,
    metricas,
    repositorio,
    linhasDeLog,
    analisar,
    encerrar,
    servidor,
  };
}
