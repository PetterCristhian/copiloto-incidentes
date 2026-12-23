import type { Embeddings } from "@langchain/core/embeddings";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { ChatOllama, OllamaEmbeddings } from "@langchain/ollama";
import { ChatOpenAI, OpenAIEmbeddings } from "@langchain/openai";
import type { Ambiente } from "../config/ambiente.ts";

export interface Provedor {
  chat: BaseChatModel;
  embeddings: Embeddings;
  modeloChat: string;
  modeloEmbeddings: string;
  similaridadeMinima: number;
}

/** RNF-03: único ponto do código que conhece os provedores. */
export function criarProvedor(env: Ambiente): Provedor {
  if (env.PROVEDOR === "openai") {
    const apiKey = env.OPENAI_API_KEY;
    return {
      chat: new ChatOpenAI({ apiKey, model: env.OPENAI_MODELO, maxRetries: 2 }),
      embeddings: new OpenAIEmbeddings({ apiKey, model: env.OPENAI_MODELO_EMBEDDINGS }),
      modeloChat: env.OPENAI_MODELO,
      modeloEmbeddings: env.OPENAI_MODELO_EMBEDDINGS,
      // Ponto de partida, ainda não calibrado: rode `npm run eval` ao usar a OpenAI.
      similaridadeMinima: env.BUSCA_SIMILARIDADE_MINIMA ?? 0.35,
    };
  }
  return {
    chat: new ChatOllama({
      baseUrl: env.OLLAMA_URL,
      model: env.OLLAMA_MODELO,
      // Sem raciocínio e sem penalidade de repetição: a saída é JSON e repete nomes de campos.
      think: false,
      temperature: 0,
      presencePenalty: 0,
      numCtx: 8192,
      numPredict: 1500,
      keepAlive: "10m",
      maxRetries: 1,
    }),
    embeddings: new OllamaEmbeddings({
      baseUrl: env.OLLAMA_URL,
      model: env.OLLAMA_MODELO_EMBEDDINGS,
      keepAlive: "10m",
    }),
    modeloChat: env.OLLAMA_MODELO,
    modeloEmbeddings: env.OLLAMA_MODELO_EMBEDDINGS,
    // Calibrado com evals/casos.ts: com resposta >= 0,585; sem resposta <= 0,513.
    similaridadeMinima: env.BUSCA_SIMILARIDADE_MINIMA ?? 0.55,
  };
}
