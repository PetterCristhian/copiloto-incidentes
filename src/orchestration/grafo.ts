import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type { Experts } from "../agents/experts.ts";
import type {
  Comunicacao,
  Diagnostico,
  Evidencia,
  Plano,
  PlanoProposto,
  Triagem,
} from "../domain/esquemas.ts";
import {
  planoTemFonte,
  validarComunicacao,
  validarDiagnostico,
  validarPlano,
} from "../domain/validacao.ts";
import type { BaseDeConhecimento } from "../rag/base-de-conhecimento.ts";
import { recuperarEvidencias } from "../rag/recuperacao.ts";

const MAXIMO_DE_PLANOS = 2;

const Estado = Annotation.Root({
  relato: Annotation<string>,
  triagem: Annotation<Triagem>,
  evidencias: Annotation<Evidencia[]>,
  diagnostico: Annotation<Diagnostico | null>,
  planoProposto: Annotation<PlanoProposto>,
  plano: Annotation<Plano | null>,
  planosFeitos: Annotation<number>,
  comunicacao: Annotation<Comunicacao>,
  avisosDoDiagnostico: Annotation<string[]>,
  avisosDoPlano: Annotation<string[]>,
  avisosDaComunicacao: Annotation<string[]>,
});
export type EstadoDaAnalise = typeof Estado.State;

const PEDIDO_DE_CORRECAO =
  "O plano anterior foi recusado porque nenhum passo citou uma evidência existente. Refaça citando em `fontes` os rótulos recebidos.";

export function criarGrafo(experts: Experts, base: BaseDeConhecimento) {
  return new StateGraph(Estado)
    .addNode("triar", async ({ relato }, config) => ({
      triagem: await experts.triagem(relato, config),
    }))
    .addNode("buscar_evidencias", async ({ relato, triagem }) => ({
      // O relato original também é consultado: uma triagem ruim não pode esconder o runbook.
      evidencias: await recuperarEvidencias(base, [relato, ...triagem.consultas.slice(0, 3)]),
    }))
    .addNode("diagnosticar", async ({ relato, triagem, evidencias }, config) => {
      const resultado = await experts.diagnostico({ relato, triagem, evidencias }, config);
      const { valor, avisos } = validarDiagnostico(resultado.diagnostico, resultado.evidencias);
      return { diagnostico: valor, evidencias: resultado.evidencias, avisosDoDiagnostico: avisos };
    })
    .addNode("planejar", async ({ relato, diagnostico, evidencias, planosFeitos = 0 }, config) => ({
      planoProposto: await experts.remediacao(
        {
          relato,
          diagnostico: diagnostico!,
          evidencias,
          ...(planosFeitos > 0 && { correcao: PEDIDO_DE_CORRECAO }),
        },
        config,
      ),
      planosFeitos: planosFeitos + 1,
    }))
    .addNode("validar_plano", ({ planoProposto, evidencias }) => {
      const { valor, avisos } = validarPlano(planoProposto, evidencias);
      return { plano: valor, avisosDoPlano: avisos };
    })
    .addNode("comunicar", async ({ triagem, diagnostico, plano, evidencias }, config) => {
      const mensagens = await experts.comunicacao(
        { triagem, diagnostico: diagnostico!, plano: plano! },
        config,
      );
      const { valor, avisos } = validarComunicacao(mensagens, evidencias);
      return { comunicacao: valor, avisosDaComunicacao: avisos };
    })
    .addNode("escalar_sem_evidencia", ({ triagem }) => ({
      diagnostico: null,
      plano: null,
      comunicacao: comunicacaoSemEvidencia(triagem),
    }))
    .addEdge(START, "triar")
    .addEdge("triar", "buscar_evidencias")
    .addConditionalEdges(
      "buscar_evidencias",
      ({ evidencias }) => (evidencias.length > 0 ? "diagnosticar" : "escalar_sem_evidencia"),
      ["diagnosticar", "escalar_sem_evidencia"],
    )
    .addEdge("diagnosticar", "planejar")
    .addEdge("planejar", "validar_plano")
    .addConditionalEdges(
      "validar_plano",
      ({ plano, planosFeitos }) =>
        planoTemFonte(plano!) || planosFeitos >= MAXIMO_DE_PLANOS ? "comunicar" : "planejar",
      ["comunicar", "planejar"],
    )
    .addEdge("comunicar", END)
    .addEdge("escalar_sem_evidencia", END)
    .compile();
}
export type Grafo = ReturnType<typeof criarGrafo>;

/** RF-05: texto fixo, sem IA, porque não há evidência para sustentar nada além disto. */
function comunicacaoSemEvidencia({ titulo, severidade }: Triagem): Comunicacao {
  return {
    tecnica: `[${severidade}] ${titulo}. A base de conhecimento não tem runbook nem incidente parecido. Acione o time responsável e registre o que for descoberto.`,
    negocio:
      "Recebemos o relato de um problema e o time responsável está sendo acionado para investigar. Enviaremos uma nova atualização assim que houver um diagnóstico.",
  };
}
