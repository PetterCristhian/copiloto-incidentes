import { BaseCallbackHandler } from "@langchain/core/callbacks/base";
import type { Serialized } from "@langchain/core/load/serializable";
import type { AIMessage, BaseMessage } from "@langchain/core/messages";
import type { LLMResult } from "@langchain/core/outputs";
import type { Span } from "../domain/esquemas.ts";
import type { Metricas } from "./metricas.ts";

type DadosDoSpan = Partial<Pick<Span, "tokensEntrada" | "tokensSaida" | "detalhe" | "erro">>;

/** Linha do tempo de uma análise: etapas do grafo, chamadas ao modelo e buscas do agente. */
export class Rastro {
  readonly spans: Span[] = [];
  readonly #origem = performance.now();

  iniciar(nome: string): (dados?: DadosDoSpan) => Span {
    const inicio = performance.now();
    return (dados = {}) => {
      const span: Span = {
        nome,
        inicioMs: Math.round(inicio - this.#origem),
        duracaoMs: Math.round(performance.now() - inicio),
        tokensEntrada: 0,
        tokensSaida: 0,
        detalhe: "",
        erro: false,
        ...dados,
      };
      this.spans.push(span);
      return span;
    };
  }

  /**
   * Cada etapa seguida do que aconteceu dentro dela. Os spans são guardados ao terminar, então as
   * chamadas internas (nome com ":") sempre chegam antes da etapa que as contém.
   */
  emOrdem(): Span[] {
    const ordenados: Span[] = [];
    let internos: Span[] = [];
    for (const span of this.spans) {
      if (span.nome.includes(":")) {
        internos.push(span);
      } else {
        ordenados.push(span, ...internos);
        internos = [];
      }
    }
    return [...ordenados, ...internos];
  }
}

/** RNF-02: liga os callbacks do LangChain ao rastro e às métricas, sem tocar nos experts. */
export class ObservadorDoLangChain extends BaseCallbackHandler {
  name = "observador-do-copiloto";
  readonly #abertos = new Map<string, { expert: string; fechar: ReturnType<Rastro["iniciar"]> }>();
  readonly #rastro: Rastro;
  readonly #metricas: Metricas;

  constructor(rastro: Rastro, metricas: Metricas) {
    super();
    this.#rastro = rastro;
    this.#metricas = metricas;
  }

  override handleChatModelStart(
    _modelo: Serialized,
    _mensagens: BaseMessage[][],
    runId: string,
    _parentRunId?: string,
    _extra?: Record<string, unknown>,
    _tags?: string[],
    metadata?: Record<string, unknown>,
  ): void {
    const expert = (metadata?.["expert"] as string | undefined) ?? "desconhecido";
    this.#abertos.set(runId, { expert, fechar: this.#rastro.iniciar(`llm:${expert}`) });
  }

  override handleLLMEnd(saida: LLMResult, runId: string): void {
    const geracao = saida.generations[0]?.[0] as { message?: AIMessage } | undefined;
    const uso = geracao?.message?.usage_metadata;
    const tokensEntrada = uso?.input_tokens ?? 0;
    const tokensSaida = uso?.output_tokens ?? 0;
    const expert = this.#fechar(runId, { tokensEntrada, tokensSaida });
    if (!expert) return;
    this.#metricas.tokens.inc({ expert, sentido: "entrada" }, tokensEntrada);
    this.#metricas.tokens.inc({ expert, sentido: "saida" }, tokensSaida);
  }

  override handleLLMError(erro: unknown, runId: string): void {
    this.#fechar(runId, { erro: true, detalhe: erro instanceof Error ? erro.name : "erro" });
  }

  override handleToolStart(_ferramenta: Serialized, entrada: string, runId: string): void {
    const fechar = this.#rastro.iniciar("ferramenta:buscar_conhecimento");
    this.#abertos.set(runId, {
      expert: "",
      fechar: (dados) => fechar({ detalhe: entrada, ...dados }),
    });
  }

  override handleToolEnd(_saida: unknown, runId: string): void {
    this.#fechar(runId, {});
  }

  override handleToolError(_erro: unknown, runId: string): void {
    this.#fechar(runId, { erro: true });
  }

  #fechar(runId: string, dados: DadosDoSpan): string | undefined {
    const aberto = this.#abertos.get(runId);
    if (!aberto) return undefined;
    this.#abertos.delete(runId);
    const { duracaoMs } = aberto.fechar(dados);
    if (aberto.expert) {
      const resultado = dados.erro ? "erro" : "ok";
      this.#metricas.chamadaLlm.observe({ expert: aberto.expert, resultado }, duracaoMs / 1000);
    }
    return aberto.expert || undefined;
  }
}
