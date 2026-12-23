import { setTimeout } from "node:timers/promises";
import { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { AIMessageChunk, type BaseMessage } from "@langchain/core/messages";
import type { ChatResult } from "@langchain/core/outputs";
import { RunnableLambda, type Runnable } from "@langchain/core/runnables";
import type { BaseLanguageModelInput } from "@langchain/core/language_models/base";

type Resposta = object | string | Error;
/** Uma resposta fixa ou uma por chamada; a última se repete. */
export type Roteiro = Record<string, Resposta | Resposta[]>;

/** Modelo falso: escolhe a resposta pelo título do prompt de sistema ("# Expert de triagem"). */
export class ModeloRoteirizado extends BaseChatModel {
  readonly entradas: { expert: string; mensagens: BaseMessage[] }[] = [];
  readonly #roteiro: Roteiro;

  readonly #demoraMs: number;

  constructor(roteiro: Roteiro, demoraMs = 0) {
    super({ maxRetries: 0 });
    this.#demoraMs = demoraMs;
    this.#roteiro = roteiro;
  }

  _llmType(): string {
    return "roteirizado";
  }

  chamadas(expert: string): BaseMessage[][] {
    return this.entradas.filter((e) => e.expert === expert).map((e) => e.mensagens);
  }

  async _generate(mensagens: BaseMessage[]): Promise<ChatResult> {
    const expert = /# Expert de (\S+)/.exec(mensagens[0]?.text ?? "")?.[1] ?? "?";
    const roteiro = this.#roteiro[expert];
    const respostas: (Resposta | undefined)[] = Array.isArray(roteiro)
      ? (roteiro as Resposta[])
      : [roteiro];
    const resposta = respostas[Math.min(this.chamadas(expert).length, respostas.length - 1)];
    this.entradas.push({ expert, mensagens: [...mensagens] });
    if (this.#demoraMs > 0) await setTimeout(this.#demoraMs);
    if (resposta === undefined) throw new Error(`Sem roteiro para o expert "${expert}"`);
    if (resposta instanceof Error) throw resposta;
    const message =
      resposta instanceof AIMessageChunk
        ? resposta
        : new AIMessageChunk({
            content: typeof resposta === "string" ? resposta : JSON.stringify(resposta),
            usage_metadata: { input_tokens: 10, output_tokens: 5, total_tokens: 15 },
          });
    return { generations: [{ text: message.text, message }] };
  }

  override bindTools(): Runnable<BaseLanguageModelInput, AIMessageChunk> {
    return this;
  }

  override withStructuredOutput(): never {
    return this.pipe(
      RunnableLambda.from((m: AIMessageChunk) => JSON.parse(m.text) as object),
    ) as unknown as never;
  }
}

export function chamarFerramenta(consulta: unknown): AIMessageChunk {
  return new AIMessageChunk({
    content: "",
    tool_calls: [{ name: "buscar_conhecimento", args: { consulta }, id: "c1", type: "tool_call" }],
  });
}
