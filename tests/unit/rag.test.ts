import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  acrescentarEvidencias,
  unirResultados,
  type TrechoEncontrado,
} from "../../src/rag/base-de-conhecimento.ts";
import {
  dividirDocumento,
  lerDocumento,
  lerPasta,
  listarServicos,
} from "../../src/rag/documentos.ts";
import { recuperarEvidencias } from "../../src/rag/recuperacao.ts";
import { nomeDaColecao } from "../../src/rag/weaviate.ts";
import { BaseEmMemoria } from "../fakes/base.ts";
import { OUTRO_RUNBOOK, RUNBOOK } from "../fakes/cenario.ts";

const CABECALHO =
  "---\nid: rb-x\ntipo: runbook\ntitulo: Meu: título\nservicos: [a-api, b-api]\n---\n";
const trecho = (documentoId: string, secao = "S", similaridade = 0.6): TrechoEncontrado => ({
  documentoId,
  secao,
  similaridade,
  tipo: "runbook",
  origem: "arquivo",
  titulo: documentoId,
  texto: documentoId,
});

describe("RF-03: leitura e divisão dos documentos", () => {
  it("lê o cabeçalho, inclusive com dois-pontos no título e quebra de linha do Windows", () => {
    const documento = lerDocumento(`${CABECALHO}\n## A\ntexto`.replaceAll("\n", "\r\n"), "x.md");
    expect(documento).toMatchObject({ titulo: "Meu: título", servicos: ["a-api", "b-api"] });
    expect(documento.corpo).toBe("## A\ntexto");
  });

  it.each([
    ["sem cabeçalho", "## A\ntexto", /cabeçalho ausente/],
    ["tipo desconhecido", CABECALHO.replace("runbook", "receita"), /tipo/],
    ["id inválido", CABECALHO.replace("rb-x", "RB X"), /id/],
  ])("recusa documento %s e diz qual arquivo", (_caso, conteudo, erro) => {
    expect(() => lerDocumento(conteudo, "x.md")).toThrow(erro);
    expect(() => lerDocumento(conteudo, "x.md")).toThrow(/^x\.md/);
  });

  it("cria um trecho por seção, com o título do documento no texto", () => {
    const trechos = dividirDocumento(RUNBOOK, "arquivo");
    expect(trechos.map((t) => t.secao)).toEqual(["Sintomas", "Correção"]);
    expect(trechos[1]?.texto).toMatch(/^Esgotamento do pool — Correção\nVolte/);
  });
});

describe("base de conhecimento do projeto", async () => {
  const documentos = await lerPasta(fileURLToPath(new URL("../../knowledge", import.meta.url)));

  it("só cita serviços que têm ficha no catálogo", () => {
    const servicos = listarServicos(documentos);
    expect(servicos).toHaveLength(6);
    for (const d of documentos) expect(servicos, d.id).toEqual(expect.arrayContaining(d.servicos));
  });

  it("mantém cada trecho dentro do limite de 1.200 caracteres", () => {
    const trechos = documentos.flatMap((d) => dividirDocumento(d, "arquivo"));
    for (const t of trechos)
      expect(t.texto.length, `${t.documentoId}/${t.secao}`).toBeLessThan(1200);
  });
});

describe("RF-03: união das buscas", () => {
  it("prioriza o que aparece bem colocado em várias consultas", () => {
    const unidos = unirResultados(
      [
        [trecho("a"), trecho("b")],
        [trecho("c"), trecho("b")],
      ],
      2,
    );
    expect(unidos.map((t) => t.documentoId)).toEqual(["b", "a"]);
  });

  it("guarda a maior similaridade do trecho repetido", () => {
    const unidos = unirResultados([[trecho("a", "S", 0.6)], [trecho("a", "S", 0.8)]], 5);
    expect(unidos).toEqual([trecho("a", "S", 0.8)]);
  });

  it("continua a numeração sem repetir evidência", () => {
    const iniciais = acrescentarEvidencias([], [trecho("a"), trecho("b")]);
    const todas = acrescentarEvidencias(iniciais, [trecho("b"), trecho("c")]);
    expect(todas.map((e) => `${e.rotulo}:${e.documentoId}`)).toEqual(["E1:a", "E2:b", "E3:c"]);
  });

  it("entrega o documento inteiro, não só o trecho encontrado", async () => {
    const base = new BaseEmMemoria([RUNBOOK, OUTRO_RUNBOOK]);
    const evidencias = await recuperarEvidencias(base, ["esgotamento de conexões"]);
    expect(evidencias.map((e) => e.secao)).toEqual(["Sintomas", "Correção"]);
  });

  it("não relê documento já reunido", async () => {
    const base = new BaseEmMemoria([RUNBOOK, OUTRO_RUNBOOK]);
    const iniciais = await recuperarEvidencias(base, ["esgotamento"]);
    const ampliadas = await recuperarEvidencias(base, ["esgotamento certificado"], iniciais);
    expect(ampliadas.slice(iniciais.length).map((e) => e.documentoId)).toEqual(["rb-certificado"]);
  });
});

it("cada modelo de embeddings usa uma coleção própria com nome válido", () => {
  expect(nomeDaColecao("bge-m3:latest")).toBe("Conhecimento_bge_m3_latest");
});
