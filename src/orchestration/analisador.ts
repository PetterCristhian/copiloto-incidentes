import { randomUUID } from "node:crypto";
import type { Logger } from "pino";
import { ErroDeAplicacao } from "../domain/erros.ts";
import type { Analise } from "../domain/esquemas.ts";
import { mascararSegredos } from "../domain/privacidade.ts";
import type { Metricas } from "../observability/metricas.ts";
import { ObservadorDoLangChain, Rastro } from "../observability/rastro.ts";
import type { BaseDeConhecimento } from "../rag/base-de-conhecimento.ts";
import type { RepositorioDeAnalises } from "../storage/repositorio.ts";
import type { EstadoDaAnalise, Grafo } from "./grafo.ts";

export interface Progresso {
  etapa: string;
  situacao: "iniciada" | "concluida";
}

export interface OpcoesDaAnalise {
  aoProgredir?: (progresso: Progresso) => void;
  sinal?: AbortSignal;
}

export interface DependenciasDoAnalisador {
  grafo: Grafo;
  base: BaseDeConhecimento;
  repositorio: RepositorioDeAnalises;
  metricas: Metricas;
  log: Logger;
  tempoLimiteMs: number;
}

export type Analisador = (relato: string, opcoes?: OpcoesDaAnalise) => Promise<Analise>;

export function criarAnalisador(deps: DependenciasDoAnalisador): Analisador {
  const { grafo, base, repositorio, metricas, tempoLimiteMs } = deps;

  /** Executa o grafo medindo cada etapa pelos eventos do LangGraph, sem instrumentar os nós. */
  async function executar(
    relato: string,
    rastro: Rastro,
    sinal: AbortSignal,
    aoProgredir: OpcoesDaAnalise["aoProgredir"],
  ): Promise<EstadoDaAnalise> {
    const emAndamento = new Map<string, ReturnType<Rastro["iniciar"]>>();
    let estado: EstadoDaAnalise | undefined;
    const eventos = await grafo.stream(
      { relato },
      {
        streamMode: ["tasks", "values"],
        signal: sinal,
        callbacks: [new ObservadorDoLangChain(rastro, metricas)],
      },
    );
    for await (const [modo, dado] of eventos) {
      if (modo === "values") {
        estado = dado;
      } else if ("input" in dado) {
        emAndamento.set(dado.id, rastro.iniciar(dado.name));
        aoProgredir?.({ etapa: dado.name, situacao: "iniciada" });
      } else {
        const span = emAndamento.get(dado.id)?.();
        if (span) metricas.etapa.observe({ etapa: dado.name }, span.duracaoMs / 1000);
        aoProgredir?.({ etapa: dado.name, situacao: "concluida" });
      }
    }
    if (!estado) throw new Error("O grafo terminou sem estado final.");
    return estado;
  }

  return async (relatoOriginal, { aoProgredir, sinal } = {}) => {
    const id = randomUUID();
    const log = deps.log.child({ analiseId: id });
    const relato = mascararSegredos(relatoOriginal);
    const rastro = new Rastro();
    const limite = AbortSignal.timeout(tempoLimiteMs);
    try {
      if (!(await base.pronta())) {
        throw new ErroDeAplicacao(503, "A base de conhecimento está fora do ar.");
      }
      log.info({ caracteres: relato.length }, "análise iniciada");
      const estado = await executar(
        relato,
        rastro,
        sinal ? AbortSignal.any([sinal, limite]) : limite,
        aoProgredir,
      );
      const analise = montarAnalise(id, relato, estado, rastro);
      repositorio.salvar(analise);

      metricas.analises.inc({ resultado: analise.situacao });
      metricas.avisos.inc(analise.avisos.length);
      const similaridades = analise.evidencias.map((e) => e.similaridade);
      if (similaridades.length > 0) metricas.similaridade.observe(Math.max(...similaridades));
      log.info(
        {
          situacao: analise.situacao,
          severidade: analise.triagem.severidade,
          evidencias: analise.evidencias.length,
          avisos: analise.avisos.length,
          duracaoMs: Math.max(...analise.rastro.map((s) => s.inicioMs + s.duracaoMs)),
        },
        "análise concluída",
      );
      return analise;
    } catch (erro) {
      metricas.analises.inc({ resultado: "erro" });
      log.error({ err: erro, rastro: rastro.emOrdem() }, "análise falhou");
      if (limite.aborted) {
        throw new ErroDeAplicacao(504, "A análise passou do tempo limite.", { cause: erro });
      }
      throw erro;
    }
  };
}

function montarAnalise(
  id: string,
  relato: string,
  estado: EstadoDaAnalise,
  rastro: Rastro,
): Analise {
  return {
    id,
    criadaEm: new Date().toISOString(),
    relato,
    situacao: estado.evidencias.length > 0 ? "com_evidencia" : "sem_evidencia",
    triagem: estado.triagem,
    evidencias: estado.evidencias,
    diagnostico: estado.diagnostico,
    plano: estado.plano,
    comunicacao: estado.comunicacao,
    avisos: [estado.avisosDoDiagnostico, estado.avisosDoPlano, estado.avisosDaComunicacao].flatMap(
      (avisos) => avisos ?? [],
    ),
    rastro: rastro.emOrdem(),
    encerramento: null,
  };
}
