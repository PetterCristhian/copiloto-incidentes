import type { Evidencia, Origem, TipoDeDocumento } from "../domain/esquemas.ts";
import type { Documento } from "./documentos.ts";

export type TrechoEncontrado = Omit<Evidencia, "rotulo">;

export interface FiltroDeBusca {
  tipos?: TipoDeDocumento[];
  limite?: number;
}

/** Contrato usado por agentes, grafo e API. A implementação real está em `weaviate.ts`. */
export interface BaseDeConhecimento {
  buscar(consulta: string, filtro?: FiltroDeBusca): Promise<TrechoEncontrado[]>;
  /** Todas as seções do documento, na ordem original. */
  obterDocumento(documentoId: string): Promise<Omit<TrechoEncontrado, "similaridade">[]>;
  indexar(documentos: Documento[], origem: Origem): Promise<number>;
  pronta(): Promise<boolean>;
}

const chave = (t: TrechoEncontrado) => `${t.documentoId}#${t.secao}`;

/**
 * Reciprocal Rank Fusion: une várias listas ordenadas somando 1 / (60 + posição). Usa só a
 * posição, então não depende de as pontuações das consultas estarem na mesma escala.
 */
export function unirResultados(listas: TrechoEncontrado[][], limite: number): TrechoEncontrado[] {
  const pontos = new Map<string, { trecho: TrechoEncontrado; valor: number }>();
  for (const lista of listas) {
    lista.forEach((trecho, posicao) => {
      const atual = pontos.get(chave(trecho));
      const melhor =
        !atual || trecho.similaridade > atual.trecho.similaridade ? trecho : atual.trecho;
      pontos.set(chave(trecho), {
        trecho: melhor,
        valor: (atual?.valor ?? 0) + 1 / (61 + posicao),
      });
    });
  }
  return [...pontos.values()]
    .sort((a, b) => b.valor - a.valor)
    .slice(0, limite)
    .map((p) => p.trecho);
}

/** Acrescenta trechos novos às evidências, sem repetir e continuando a numeração E1, E2... */
export function acrescentarEvidencias(
  atuais: Evidencia[],
  encontrados: TrechoEncontrado[],
): Evidencia[] {
  const vistos = new Set(atuais.map(chave));
  const novos = encontrados.filter((t) => !vistos.has(chave(t)));
  return [...atuais, ...novos.map((t, i) => ({ ...t, rotulo: `E${atuais.length + i + 1}` }))];
}
