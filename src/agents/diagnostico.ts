import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import {
  HumanMessage,
  SystemMessage,
  ToolMessage,
  type BaseMessage,
} from "@langchain/core/messages";
import type { RunnableConfig } from "@langchain/core/runnables";
import { tool, ToolInputParsingException } from "@langchain/core/tools";
import { z } from "zod";
import {
  esquemaDiagnostico,
  type Diagnostico,
  type Evidencia,
  type Triagem,
} from "../domain/esquemas.ts";
import type { BaseDeConhecimento } from "../rag/base-de-conhecimento.ts";
import { recuperarEvidencias } from "../rag/recuperacao.ts";
import { comoDados, configDoExpert, criarExpert, formatarEvidencias, lerPrompt } from "./expert.ts";

const MAXIMO_DE_RODADAS = 2;
const DOCUMENTOS_POR_BUSCA = 1;

export type ExpertDeDiagnostico = (
  entrada: { relato: string; triagem: Triagem; evidencias: Evidencia[] },
  config?: RunnableConfig,
) => Promise<{ diagnostico: Diagnostico; evidencias: Evidencia[] }>;

/**
 * Expert com autonomia limitada: primeiro decide se precisa buscar mais (com ferramenta), depois
 * diagnostica. São duas chamadas porque saída estruturada e ferramentas juntas confundem modelos
 * pequenos, e o limite de rodadas impede um laço sem fim.
 */
export function criarExpertDeDiagnostico(
  modelo: BaseChatModel,
  base: BaseDeConhecimento,
): ExpertDeDiagnostico {
  if (!modelo.bindTools) throw new Error("O modelo configurado não aceita ferramentas.");
  const diagnosticar = criarExpert(modelo, "diagnostico", esquemaDiagnostico);
  const promptDeInvestigacao = new SystemMessage(lerPrompt("investigacao"));
  const definicao = {
    name: "buscar_conhecimento",
    description: "Busca runbooks e postmortems. Use uma consulta curta com termos técnicos.",
    schema: z.object({ consulta: z.string().min(3).max(300) }),
  };
  const comFerramenta = modelo.bindTools([
    tool(() => "", definicao), // O modelo só precisa da definição; a execução está em `investigar`.
  ]);

  async function investigar(contexto: string, iniciais: Evidencia[], config?: RunnableConfig) {
    let evidencias = iniciais;
    const buscar = tool(async ({ consulta }) => {
      const ampliadas = await recuperarEvidencias(
        base,
        [consulta],
        evidencias,
        DOCUMENTOS_POR_BUSCA,
      );
      const novas = ampliadas.slice(evidencias.length);
      evidencias = ampliadas;
      return novas.length > 0 ? formatarEvidencias(novas) : "Nenhuma evidência nova.";
    }, definicao);

    const mensagens: BaseMessage[] = [
      promptDeInvestigacao,
      new HumanMessage(`${contexto}\n\n${formatarEvidencias(iniciais)}`),
    ];
    for (let rodada = 0; rodada < MAXIMO_DE_RODADAS; rodada++) {
      const resposta = await comFerramenta.invoke(
        mensagens,
        configDoExpert("investigacao", config),
      );
      const chamadas = resposta.tool_calls ?? [];
      if (chamadas.length === 0) break;
      mensagens.push(resposta);
      // Em sequência: cada busca numera as evidências a partir da anterior.
      for (const chamada of chamadas) {
        const content = await executarFerramenta(() =>
          buscar.invoke(
            chamada.args as { consulta: string },
            configDoExpert("investigacao", config),
          ),
        );
        mensagens.push(new ToolMessage({ content, tool_call_id: chamada.id ?? "" }));
      }
    }
    return evidencias;
  }

  return async ({ relato, triagem, evidencias: iniciais }, config) => {
    const contexto = [
      comoDados("relato", relato),
      `Serviços afetados: ${triagem.servicos.join(", ") || "não identificados"}`,
      `Buscas já feitas: ${triagem.consultas.join("; ")}`,
    ].join("\n\n");
    const evidencias = await investigar(contexto, iniciais, config);
    const diagnostico = await diagnosticar(
      `${contexto}\n\n${formatarEvidencias(evidencias)}`,
      config,
    );
    return { diagnostico, evidencias };
  };
}

/** Argumento inválido volta para o modelo como texto; outros erros interrompem a análise. */
async function executarFerramenta(executar: () => Promise<string>): Promise<string> {
  try {
    return await executar();
  } catch (erro) {
    if (erro instanceof ToolInputParsingException) {
      return "Consulta inválida: envie um texto de 3 a 300 caracteres.";
    }
    throw erro;
  }
}
