import { lerAmbiente } from "../config/ambiente.ts";
import { criarProvedor } from "../llm/provedores.ts";
import { lerPasta } from "./documentos.ts";
import { conectarWeaviate, criarBaseWeaviate, nomeDaColecao } from "./weaviate.ts";

const env = lerAmbiente();
const provedor = criarProvedor(env);
const documentos = await lerPasta("knowledge");
const cliente = await conectarWeaviate(env);
try {
  const base = await criarBaseWeaviate({
    cliente,
    embeddings: provedor.embeddings,
    colecao: nomeDaColecao(provedor.modeloEmbeddings),
    limite: env.BUSCA_LIMITE,
    similaridadeMinima: provedor.similaridadeMinima,
  });
  const total = await base.indexar(documentos, "arquivo");
  process.stdout.write(
    `${documentos.length} documentos e ${total} trechos indexados com ${provedor.modeloEmbeddings}.\n`,
  );
} finally {
  await cliente.close();
}
