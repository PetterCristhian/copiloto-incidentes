import { ErroDeAplicacao } from "../domain/erros.ts";
import type { Analise, Encerramento } from "../domain/esquemas.ts";
import { mascararSegredos } from "../domain/privacidade.ts";
import type { BaseDeConhecimento } from "../rag/base-de-conhecimento.ts";
import type { Documento } from "../rag/documentos.ts";
import type { RepositorioDeAnalises } from "../storage/repositorio.ts";

export type DadosDoEncerramento = Omit<Encerramento, "encerradoEm">;
export type Encerrador = (id: string, dados: DadosDoEncerramento) => Promise<Encerramento>;

/** Uma linha com "## " no texto digitado abriria uma seção nova e quebraria o trecho. */
const comoParagrafo = (texto: string) =>
  mascararSegredos(texto)
    .replace(/^#+\s*/gm, "")
    .trim();

export function montarPostmortem(analise: Analise, dados: DadosDoEncerramento): Documento {
  const { triagem, criadaEm, relato } = analise;
  const secoes = {
    Resumo: `Em ${criadaEm.slice(0, 10)}, severidade ${triagem.severidade}. ${comoParagrafo(relato)}`,
    "Causa raiz": dados.causaRaiz,
    Solução: dados.solucao,
    Prevenção: dados.prevencao,
  };
  return {
    id: `aprendido-${analise.id}`,
    tipo: "postmortem",
    titulo: triagem.titulo,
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
  return async (id, dados) => {
    const analise = repositorio.buscar(id);
    if (!analise) throw new ErroDeAplicacao(404, "Análise não encontrada.");
    const jaEncerrada = () => new ErroDeAplicacao(409, "Esta análise já foi encerrada.");
    if (analise.encerramento) throw jaEncerrada();

    const limpos: DadosDoEncerramento = {
      causaRaiz: comoParagrafo(dados.causaRaiz),
      solucao: comoParagrafo(dados.solucao),
      prevencao: comoParagrafo(dados.prevencao),
    };
    // Indexa antes de marcar: se o Weaviate falhar, a pessoa pode tentar de novo.
    await base.indexar([montarPostmortem(analise, limpos)], "aplicacao");
    const encerramento = { ...limpos, encerradoEm: new Date().toISOString() };
    if (!repositorio.encerrar(id, encerramento)) throw jaEncerrada();
    return encerramento;
  };
}
