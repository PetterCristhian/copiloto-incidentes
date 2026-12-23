import { ErroDeAplicacao } from "../domain/erros.ts";
import type { Analise, Encerramento } from "../domain/esquemas.ts";
import { mascararSegredos } from "../domain/privacidade.ts";
import type { BaseDeConhecimento } from "../rag/base-de-conhecimento.ts";
import type { Documento } from "../rag/documentos.ts";
import type { RepositorioDeAnalises } from "../storage/repositorio.ts";

export type DadosDoEncerramento = Omit<Encerramento, "encerradoEm">;
export type Encerrador = (id: string, dados: DadosDoEncerramento) => Promise<Encerramento>;

const TAMANHO_DO_TITULO = 90;

/** Uma linha com "## " no texto digitado abriria uma seção nova e quebraria o trecho. */
const comoParagrafo = (texto: string) =>
  mascararSegredos(texto)
    .replace(/^(?:\s*#+\s*)+/gm, "")
    .trim();

/** O texto é todo de pessoas: a base não aprende com a saída do modelo (spec 002). */
export function montarPostmortem(analise: Analise, dados: DadosDoEncerramento): Documento {
  const { triagem, criadaEm, relato } = analise;
  const secoes = {
    Resumo: comoParagrafo(relato),
    "Causa raiz": dados.causaRaiz,
    Solução: dados.solucao,
    Prevenção: dados.prevencao,
  };
  return {
    id: `aprendido-${analise.id}`,
    tipo: "postmortem",
    titulo: `Incidente de ${criadaEm.slice(0, 10)}: ${comoParagrafo(relato).split("\n", 1)[0]!.slice(0, TAMANHO_DO_TITULO)}`,
    servicos: triagem.servicos,
    corpo: Object.entries(secoes)
      .map(([titulo, texto]) => `## ${titulo}\n${texto}`)
      .join("\n\n"),
  };
}

export function criarEncerrador(
  repositorio: RepositorioDeAnalises,
  base: BaseDeConhecimento,
): Encerrador {
  const emAndamento = new Set<string>();

  return async (id, dados) => {
    const analise = repositorio.buscar(id);
    if (!analise) throw new ErroDeAplicacao(404, "Análise não encontrada.");
    const jaEncerrada = () => new ErroDeAplicacao(409, "Esta análise já foi encerrada.");
    if (analise.encerramento || emAndamento.has(id)) throw jaEncerrada();

    const limpos: DadosDoEncerramento = {
      causaRaiz: comoParagrafo(dados.causaRaiz),
      solucao: comoParagrafo(dados.solucao),
      prevencao: comoParagrafo(dados.prevencao),
    };
    // Dois pedidos ao mesmo tempo deixariam a base com um texto e o histórico com outro.
    emAndamento.add(id);
    try {
      // Indexa antes de marcar: se o Weaviate falhar, a pessoa pode tentar de novo.
      await base.indexar([montarPostmortem(analise, limpos)], "aplicacao");
      const encerramento = { ...limpos, encerradoEm: new Date().toISOString() };
      if (!repositorio.encerrar(id, encerramento)) throw jaEncerrada();
      return encerramento;
    } finally {
      emAndamento.delete(id);
    }
  };
}
