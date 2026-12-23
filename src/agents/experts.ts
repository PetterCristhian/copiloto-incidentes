import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { RunnableConfig } from "@langchain/core/runnables";
import {
  esquemaComunicacao,
  esquemaPlanoProposto,
  esquemaTriagem,
  type Comunicacao,
  type Diagnostico,
  type Evidencia,
  type Plano,
  type PlanoProposto,
  type Triagem,
} from "../domain/esquemas.ts";
import { comoDados, criarExpert, formatarEvidencias } from "./expert.ts";
import { criarExpertDeDiagnostico, type ExpertDeDiagnostico } from "./diagnostico.ts";
import type { BaseDeConhecimento } from "../rag/base-de-conhecimento.ts";

export interface Politicas {
  severidade: string;
  comunicacao: string;
}

export interface Experts {
  triagem(relato: string, config?: RunnableConfig): Promise<Triagem>;
  diagnostico: ExpertDeDiagnostico;
  remediacao(
    entrada: {
      relato: string;
      diagnostico: Diagnostico;
      evidencias: Evidencia[];
      correcao?: string;
    },
    config?: RunnableConfig,
  ): Promise<PlanoProposto>;
  comunicacao(
    entrada: { triagem: Triagem; diagnostico: Diagnostico; plano: Plano },
    config?: RunnableConfig,
  ): Promise<Comunicacao>;
}

export function criarExperts(deps: {
  modelo: BaseChatModel;
  base: BaseDeConhecimento;
  servicos: string[];
  politicas: Politicas;
}): Experts {
  const { modelo, base, servicos, politicas } = deps;
  const triagem = criarExpert(modelo, "triagem", esquemaTriagem);
  const remediacao = criarExpert(modelo, "remediacao", esquemaPlanoProposto);
  const comunicacao = criarExpert(modelo, "comunicacao", esquemaComunicacao);

  return {
    diagnostico: criarExpertDeDiagnostico(modelo, base),

    async triagem(relato, config) {
      const entrada = [
        `Catálogo de serviços: ${servicos.join(", ")}`,
        `Política de severidade:\n${politicas.severidade}`,
        comoDados("relato", relato),
      ];
      const resultado = await triagem(entrada.join("\n\n"), config);
      return { ...resultado, servicos: resultado.servicos.filter((s) => servicos.includes(s)) };
    },

    remediacao({ relato, diagnostico, evidencias, correcao }, config) {
      const entrada = [
        comoDados("relato", relato),
        comoDados("diagnostico", JSON.stringify(diagnostico)),
        formatarEvidencias(evidencias),
        correcao ?? "",
      ];
      return remediacao(entrada.filter(Boolean).join("\n\n"), config);
    },

    comunicacao({ triagem: classificacao, diagnostico, plano }, config) {
      const { titulo, severidade, servicos: afetados, sintomas } = classificacao;
      const incidente = {
        titulo,
        severidade,
        servicos: afetados,
        sintomas,
        diagnostico: diagnostico.resumo,
        proximasAcoes: plano.passos.map((p) => p.acao),
      };
      const entrada = [
        `Política de comunicação:\n${politicas.comunicacao}`,
        comoDados("incidente", JSON.stringify(incidente)),
      ];
      return comunicacao(entrada.join("\n\n"), config);
    },
  };
}
