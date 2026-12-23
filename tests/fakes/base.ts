import type { BaseDeConhecimento, TrechoEncontrado } from "../../src/rag/base-de-conhecimento.ts";
import type { Origem } from "../../src/domain/esquemas.ts";
import { dividirDocumento, type Documento } from "../../src/rag/documentos.ts";

/** Base em memória: encontra um trecho quando ele contém alguma palavra longa da consulta. */
export class BaseEmMemoria implements BaseDeConhecimento {
  readonly documentos = new Map<string, { documento: Documento; origem: Origem }>();
  readonly consultas: string[] = [];
  noAr = true;

  constructor(documentos: Documento[] = []) {
    for (const d of documentos) this.documentos.set(d.id, { documento: d, origem: "arquivo" });
  }

  async buscar(consulta: string): Promise<TrechoEncontrado[]> {
    this.consultas.push(consulta);
    const palavras = consulta.toLowerCase().match(/[\wà-ú]{6,}/g) ?? [];
    return this.#trechos()
      .filter((t) => palavras.some((p) => t.texto.toLowerCase().includes(p)))
      .map((t) => ({ ...t, similaridade: 0.7 }));
  }

  async obterDocumento(id: string) {
    return this.#trechos().filter((t) => t.documentoId === id);
  }

  async indexar(documentos: Documento[], origem: Origem): Promise<number> {
    for (const documento of documentos) this.documentos.set(documento.id, { documento, origem });
    return documentos.length;
  }

  async pronta(): Promise<boolean> {
    return this.noAr;
  }

  #trechos() {
    return [...this.documentos.values()].flatMap(({ documento, origem }) =>
      dividirDocumento(documento, origem).map(
        ({ documentoId, tipo, titulo, secao, texto, origem: o }) => ({
          documentoId,
          tipo,
          titulo,
          secao,
          texto,
          origem: o,
        }),
      ),
    );
  }
}
