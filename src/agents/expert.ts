import { readFileSync } from "node:fs";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { RunnableConfig } from "@langchain/core/runnables";
import type { z } from "zod";
import type { Evidencia } from "../domain/esquemas.ts";

export function lerPrompt(nome: string): string {
  return readFileSync(new URL(`./prompts/${nome}.md`, import.meta.url), "utf8");
}

/** Identifica o expert nos callbacks, que alimentam o rastro e as métricas. */
export function configDoExpert(nome: string, config: RunnableConfig = {}): RunnableConfig {
  return { ...config, runName: nome, metadata: { ...config.metadata, expert: nome } };
}

/** Delimita conteúdo externo. O fechamento da marcação é removido para o texto não "escapar". */
export function comoDados(marcacao: string, conteudo: string): string {
  const seguro = conteudo.replace(new RegExp(`</?${marcacao}\\b[^>]*>`, "gi"), "");
  return `<${marcacao}>\n${seguro}\n</${marcacao}>`;
}

export function formatarEvidencias(evidencias: Evidencia[]): string {
  const textos = evidencias.map((e) => {
    const origem = e.tipo === "postmortem" ? "incidente ANTERIOR, já resolvido" : e.tipo;
    return `[${e.rotulo}] (${origem}) ${e.texto}`;
  });
  return comoDados("evidencias", textos.join("\n\n"));
}

export type Expert<T> = (entrada: string, config?: RunnableConfig) => Promise<T>;

/** Expert com prompt próprio e saída estruturada, validada pelo esquema Zod. */
export function criarExpert<T extends Record<string, unknown>>(
  modelo: BaseChatModel,
  nome: string,
  esquema: z.ZodType<T>,
): Expert<T> {
  const sistema = new SystemMessage(lerPrompt(nome));
  const estruturado = modelo
    .withStructuredOutput<T>(esquema, { name: nome })
    .withRetry({ stopAfterAttempt: 2 });
  return async (entrada, config) =>
    esquema.parse(
      await estruturado.invoke([sistema, new HumanMessage(entrada)], configDoExpert(nome, config)),
    );
}
