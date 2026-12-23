import { pino } from "pino";
import { criarExperts } from "./agents/experts.ts";
import { criarServidor } from "./api/servidor.ts";
import type { Ambiente } from "./config/ambiente.ts";
import { criarProvedor } from "./llm/provedores.ts";
import { criarMetricas } from "./observability/metricas.ts";
import { criarAnalisador } from "./orchestration/analisador.ts";
import { criarEncerrador } from "./orchestration/encerramento.ts";
import { criarGrafo } from "./orchestration/grafo.ts";
import { lerPasta, listarServicos, type Documento } from "./rag/documentos.ts";
import { conectarWeaviate, criarBaseWeaviate, nomeDaColecao } from "./rag/weaviate.ts";
import { RepositorioDeAnalises } from "./storage/repositorio.ts";

function lerPolitica(documentos: Documento[], id: string): string {
  const politica = documentos.find((d) => d.id === id);
  if (!politica) throw new Error(`Política obrigatória ausente em knowledge/: ${id}`);
  return politica.corpo;
}

/** Único lugar que cria dependências reais. Os testes montam as mesmas peças com dublês. */
export async function montarAplicacao(env: Ambiente) {
  const log = pino({ level: env.LOG_LEVEL });
  const provedor = criarProvedor(env);
  const documentos = await lerPasta("knowledge");
  const cliente = await conectarWeaviate(env);
  const base = await criarBaseWeaviate({
    cliente,
    embeddings: provedor.embeddings,
    colecao: nomeDaColecao(provedor.modeloEmbeddings),
    limite: env.BUSCA_LIMITE,
    similaridadeMinima: provedor.similaridadeMinima,
  });
  const experts = criarExperts({
    modelo: provedor.chat,
    base,
    servicos: listarServicos(documentos),
    politicas: {
      severidade: lerPolitica(documentos, "pl-severidade"),
      comunicacao: lerPolitica(documentos, "pl-comunicacao"),
    },
  });
  const metricas = criarMetricas();
  const repositorio = new RepositorioDeAnalises(env.BANCO);
  const analisar = criarAnalisador({
    grafo: criarGrafo(experts, base),
    base,
    repositorio,
    metricas,
    log,
    tempoLimiteMs: env.TEMPO_LIMITE_ANALISE_MS,
  });
  const encerrar = criarEncerrador(repositorio, base);
  const servidor = criarServidor({ analisar, encerrar, base, repositorio, metricas, log });
  servidor.addHook("onClose", async () => {
    repositorio.fechar();
    await cliente.close();
  });
  log.info(
    { modelo: provedor.modeloChat, embeddings: provedor.modeloEmbeddings },
    "aplicação montada",
  );
  return { servidor, experts, base, analisar };
}
