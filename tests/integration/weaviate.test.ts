import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { WeaviateClient } from "weaviate-client";
import { Embeddings } from "@langchain/core/embeddings";
import { lerAmbiente } from "../../src/config/ambiente.ts";
import type { BaseDeConhecimento } from "../../src/rag/base-de-conhecimento.ts";
import type { Documento } from "../../src/rag/documentos.ts";
import { conectarWeaviate, criarBaseWeaviate } from "../../src/rag/weaviate.ts";
import { OUTRO_RUNBOOK, RUNBOOK } from "../fakes/cenario.ts";

const VOCABULARIO = ["conexões", "certificado", "fila", "memória", "impressora"];

/** Vetor pela presença de palavras: previsível, sem modelo, mas passa pelo Weaviate de verdade. */
class EmbeddingsPorPalavra extends Embeddings {
  constructor() {
    super({});
  }
  async embedQuery(texto: string): Promise<number[]> {
    return [...VOCABULARIO.map((p) => (texto.toLowerCase().includes(p) ? 1 : 0)), 0.1];
  }
  async embedDocuments(textos: string[]): Promise<number[][]> {
    return Promise.all(textos.map((t) => this.embedQuery(t)));
  }
}

const COLECAO = `Teste_${process.pid}_${Date.now()}`;
const APRENDIDO: Documento = {
  id: "aprendido-1",
  tipo: "postmortem",
  titulo: "Fila travada",
  servicos: ["estoque-worker"],
  corpo: "## Causa raiz\nA fila travou por mensagem inválida.",
};
let cliente: WeaviateClient;
let base: BaseDeConhecimento;

beforeAll(async () => {
  cliente = await conectarWeaviate(lerAmbiente({}));
  base = await criarBaseWeaviate({
    cliente,
    embeddings: new EmbeddingsPorPalavra(),
    colecao: COLECAO,
    limite: 5,
    similaridadeMinima: 0.55,
  });
  await base.indexar([RUNBOOK, OUTRO_RUNBOOK], "arquivo");
});
afterAll(async () => {
  await cliente.collections.delete(COLECAO);
  await cliente.close();
});

describe("Weaviate real", () => {
  it("RF-03: encontra pelo significado e informa a similaridade absoluta", async () => {
    const [primeiro] = await base.buscar("muitas conexões abertas");
    expect(primeiro).toMatchObject({ documentoId: "rb-pool", secao: "Sintomas", tipo: "runbook" });
    expect(primeiro?.similaridade).toBeGreaterThan(0.9);
  });

  it("RF-05: descarta tudo quando nada passa da similaridade mínima", async () => {
    // "erro" existe no texto, então a palavra-chave sozinha traria resultado.
    expect(await base.buscar("impressora com erro")).toEqual([]);
  });

  it("filtra por tipo de documento", async () => {
    expect(await base.buscar("conexões", { tipos: ["postmortem"] })).toEqual([]);
    expect(await base.buscar("conexões", { tipos: ["runbook"] })).not.toEqual([]);
  });

  it("devolve o documento completo na ordem original", async () => {
    const secoes = await base.obterDocumento("rb-pool");
    expect(secoes.map((s) => s.secao)).toEqual(["Sintomas", "Correção"]);
  });

  it("RF-12 e RF-13: o aprendido é encontrado e sobrevive à reingestão dos arquivos", async () => {
    await base.indexar([APRENDIDO], "aplicacao");
    await base.indexar([APRENDIDO], "aplicacao"); // repetir não duplica
    expect(await base.obterDocumento("aprendido-1")).toHaveLength(1);

    await base.indexar([RUNBOOK], "arquivo"); // OUTRO_RUNBOOK saiu da pasta
    expect((await base.buscar("fila parada"))[0]?.documentoId).toBe("aprendido-1");
    expect(await base.obterDocumento("rb-certificado")).toEqual([]);
    expect(await base.obterDocumento("rb-pool")).toHaveLength(2);
  });
});
