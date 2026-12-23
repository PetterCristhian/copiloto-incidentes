import type { Evidencia } from "../domain/esquemas.ts";
import {
  acrescentarEvidencias,
  unirResultados,
  type BaseDeConhecimento,
  type TrechoEncontrado,
} from "./base-de-conhecimento.ts";

/** Documentos lidos por inteiro. Com mais do que isso, o contexto do modelo local transborda. */
const MAXIMO_DE_DOCUMENTOS = 3;
const TIPOS_DE_SOLUCAO = ["runbook", "postmortem"] as const;

/**
 * Busca por trecho, entrega por documento: o relato se parece com a seção "Sintomas", mas quem
 * resolve é a seção "Correção". Por isso os melhores documentos entram completos.
 */
export async function recuperarEvidencias(
  base: BaseDeConhecimento,
  consultas: string[],
  atuais: Evidencia[] = [],
  maximoDeDocumentos = MAXIMO_DE_DOCUMENTOS,
): Promise<Evidencia[]> {
  const listas = await Promise.all(
    consultas.map((consulta) => base.buscar(consulta, { tipos: [...TIPOS_DE_SOLUCAO] })),
  );
  const melhores = unirResultados(listas, Infinity);

  const similaridadePorDocumento = new Map<string, number>();
  for (const { documentoId, similaridade } of melhores) {
    const maior = Math.max(similaridade, similaridadePorDocumento.get(documentoId) ?? 0);
    similaridadePorDocumento.set(documentoId, maior);
  }

  const jaLidos = new Set(atuais.map((e) => e.documentoId));
  const escolhidos = [...similaridadePorDocumento]
    .filter(([id]) => !jaLidos.has(id))
    .slice(0, maximoDeDocumentos);
  const secoes = await Promise.all(
    escolhidos.map(async ([id, similaridade]): Promise<TrechoEncontrado[]> => {
      const documento = await base.obterDocumento(id);
      return documento.map((trecho) => ({ ...trecho, similaridade }));
    }),
  );
  return acrescentarEvidencias(atuais, secoes.flat());
}
