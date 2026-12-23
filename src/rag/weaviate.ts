import type { Embeddings } from "@langchain/core/embeddings";
import { Document } from "@langchain/core/documents";
import { WeaviateStore } from "@langchain/weaviate";
import weaviate, {
  configure,
  dataType,
  Filters,
  generateUuid5,
  tokenization,
  vectorDistances,
  type WeaviateClient,
} from "weaviate-client";
import type { Ambiente } from "../config/ambiente.ts";
import { ErroDeAplicacao } from "../domain/erros.ts";
import type { Origem, TipoDeDocumento } from "../domain/esquemas.ts";
import type {
  BaseDeConhecimento,
  FiltroDeBusca,
  TrechoEncontrado,
} from "./base-de-conhecimento.ts";
import { dividirDocumento, type Documento } from "./documentos.ts";

const CAMPOS = ["documentoId", "tipo", "titulo", "secao", "servicos", "origem", "ordem"];
/** Peso do vetor na busca híbrida; o restante é da busca por palavra-chave (BM25). */
const PESO_DO_VETOR = 0.6;
/** Candidatos lidos antes do corte por similaridade. */
const FATOR_DE_CANDIDATOS = 3;

export interface OpcoesDaBase {
  cliente: WeaviateClient;
  embeddings: Embeddings;
  colecao: string;
  limite: number;
  similaridadeMinima: number;
}

/** Vetores de modelos diferentes não são comparáveis, então cada modelo tem sua coleção. */
export function nomeDaColecao(modeloEmbeddings: string): string {
  return `Conhecimento_${modeloEmbeddings.replace(/[^a-zA-Z0-9]/g, "_")}`;
}

export function conectarWeaviate(env: Ambiente): Promise<WeaviateClient> {
  return weaviate.connectToCustom({
    httpHost: env.WEAVIATE_HOST,
    httpPort: env.WEAVIATE_PORT,
    httpSecure: false,
    grpcHost: env.WEAVIATE_HOST,
    grpcPort: env.WEAVIATE_GRPC_PORT,
    grpcSecure: false,
  });
}

export async function criarBaseWeaviate(opcoes: OpcoesDaBase): Promise<BaseDeConhecimento> {
  const { cliente, embeddings, colecao: nome, similaridadeMinima } = opcoes;
  const palavraExata = { dataType: dataType.TEXT, tokenization: tokenization.FIELD } as const;

  const loja = await WeaviateStore.initialize(embeddings, {
    client: cliente,
    textKey: "texto",
    metadataKeys: CAMPOS,
    indexName: nome,
    schema: {
      name: nome,
      vectorizers: configure.vectors.selfProvided({
        vectorIndexConfig: configure.vectorIndex.hnsw({ distanceMetric: vectorDistances.COSINE }),
      }),
      properties: [
        { name: "texto", dataType: dataType.TEXT },
        { name: "documentoId", ...palavraExata },
        { name: "tipo", ...palavraExata },
        { name: "titulo", dataType: dataType.TEXT, indexSearchable: false },
        { name: "secao", dataType: dataType.TEXT, indexSearchable: false },
        { name: "servicos", dataType: dataType.TEXT_ARRAY, tokenization: tokenization.FIELD },
        { name: "origem", ...palavraExata },
        { name: "ordem", dataType: dataType.INT },
      ],
    },
  });
  const colecao = cliente.collections.get(nome);

  function paraTrecho(documento: Document): Omit<TrechoEncontrado, "similaridade"> {
    const m = documento.metadata;
    return {
      documentoId: String(m["documentoId"]),
      origem: m["origem"] as Origem,
      tipo: m["tipo"] as TipoDeDocumento,
      titulo: String(m["titulo"]),
      secao: String(m["secao"]),
      texto: documento.pageContent,
    };
  }

  async function buscar(consulta: string, filtro: FiltroDeBusca = {}): Promise<TrechoEncontrado[]> {
    const limite = filtro.limite ?? opcoes.limite;
    const candidatos = limite * FATOR_DE_CANDIDATOS;
    const filters = filtro.tipos && colecao.filter.byProperty("tipo").containsAny(filtro.tipos);
    const vetor = await embeddings.embedQuery(consulta);

    // A híbrida dá a ordem; a vetorial dá a similaridade absoluta usada no corte.
    const [ordenados, vizinhos] = await Promise.all([
      loja.hybridSearch(consulta, {
        vector: vetor,
        alpha: PESO_DO_VETOR,
        limit: candidatos,
        ...(filters && { filters }),
      }),
      loja.similaritySearchVectorWithScore(vetor, candidatos * 2, filters),
    ]);
    const similaridades = new Map(vizinhos.map(([doc, distancia]) => [doc.id, 1 - distancia]));

    return ordenados
      .map((doc) => ({ ...paraTrecho(doc), similaridade: similaridades.get(doc.id) ?? 0 }))
      .filter((trecho) => trecho.similaridade >= similaridadeMinima)
      .slice(0, limite);
  }

  async function obterDocumento(documentoId: string) {
    const { objects } = await colecao.query.fetchObjects({
      filters: colecao.filter.byProperty("documentoId").equal(documentoId),
      limit: 50,
    });
    return objects
      .map(
        (o) =>
          new Document({ pageContent: o.properties["texto"] as string, metadata: o.properties }),
      )
      .sort((a, b) => Number(a.metadata["ordem"]) - Number(b.metadata["ordem"]))
      .map(paraTrecho);
  }

  async function indexar(documentos: Documento[], origem: Origem): Promise<number> {
    const trechos = documentos.flatMap((d) => dividirDocumento(d, origem));
    const ids = trechos.map((t) => generateUuid5(`${t.documentoId}#${t.ordem}`));
    const vetores = await embeddings.embedDocuments(trechos.map((t) => t.texto));

    const daMesmaOrigem = colecao.filter.byProperty("origem").equal(origem);
    // Arquivos são reindexados por inteiro, o que elimina os que saíram da pasta (RF-13).
    const antigos =
      origem === "arquivo"
        ? daMesmaOrigem
        : Filters.and(
            daMesmaOrigem,
            colecao.filter.byProperty("documentoId").containsAny(documentos.map((d) => d.id)),
          );
    await colecao.data.deleteMany(antigos);
    if (trechos.length === 0) return 0;

    await loja.addVectors(
      vetores,
      trechos.map(({ texto, ...metadata }) => new Document({ pageContent: texto, metadata })),
      { ids },
    );
    return trechos.length;
  }

  return {
    buscar: comErroClaro(buscar),
    obterDocumento: comErroClaro(obterDocumento),
    indexar: comErroClaro(indexar),
    pronta: () => cliente.isReady(),
  };
}

/** O Weaviate pode cair depois da checagem inicial; quem chamou recebe 503, não erro interno. */
function comErroClaro<A extends unknown[], R>(operacao: (...args: A) => Promise<R>) {
  return async (...args: A): Promise<R> => {
    try {
      return await operacao(...args);
    } catch (erro) {
      throw new ErroDeAplicacao(
        503,
        "A base de conhecimento não respondeu. Verifique o Weaviate e o modelo de embeddings.",
        { cause: erro },
      );
    }
  };
}
