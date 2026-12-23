import { readFileSync } from "node:fs";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { RunnableConfig } from "@langchain/core/runnables";
import type { z } from "zod";
import { ErroDeAplicacao } from "../domain/erros.ts";
import type { Evidencia } from "../domain/esquemas.ts";

export function lerPrompt(nome: string): string {
  return readFileSync(new URL(`./prompts/${nome}.md`, import.meta.url), "utf8");
}

/** Identifica o expert nos callbacks, que alimentam o rastro e as métricas. */
export function configDoExpert(nome: string, config: RunnableConfig = {}): RunnableConfig {
  return { ...config, runName: nome, metadata: { ...config.metadata, expert: nome } };
}

const MARCACOES = ["relato", "evidencias", "buscas", "diagnostico", "incidente"] as const;
type Marcacao = (typeof MARCACOES)[number];
const ABERTURA_DE_MARCACAO = new RegExp(`<(?=\\s*/?\\s*(?:${MARCACOES.join("|")})\\b)`, "gi");

/**
 * Delimita conteúdo externo. Nenhuma marcação do prompt pode vir de dentro do conteúdo, nem a de
 * outro bloco. O "<" é trocado em vez de removido, porque remover pode formar uma marcação nova.
 */
export function comoDados(marcacao: Marcacao, conteudo: string): string {
  return `<${marcacao}>\n${conteudo.replace(ABERTURA_DE_MARCACAO, "&lt;")}\n</${marcacao}>`;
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
  return (entrada, config) =>
    chamarModelo(
      async () =>
        esquema.parse(
          await estruturado.invoke(
            [sistema, new HumanMessage(entrada)],
            configDoExpert(nome, config),
          ),
        ),
      config,
    );
}

/** Modelo desligado ou resposta fora do formato: o usuário recebe a causa provável, não um 500. */
export async function chamarModelo<T>(
  chamada: () => Promise<T>,
  config?: RunnableConfig,
): Promise<T> {
  try {
    return await chamada();
  } catch (erro) {
    if (config?.signal?.aborted) throw erro;
    throw new ErroDeAplicacao(
      502,
      "O modelo de IA não respondeu ou devolveu um formato inválido. Verifique o provedor e tente de novo.",
      { cause: erro },
    );
  }
}
