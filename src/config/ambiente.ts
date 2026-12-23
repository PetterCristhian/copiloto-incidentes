import { z } from "zod";

/** No .env, `VARIAVEL=` chega como texto vazio e deve valer o mesmo que ausente. */
const vazioComoAusente = (valor: unknown) => (valor === "" ? undefined : valor);
const texto = (padrao: string) => z.preprocess(vazioComoAusente, z.string().default(padrao));
const inteiro = (padrao: number) =>
  z.preprocess(vazioComoAusente, z.coerce.number().int().positive().default(padrao));

const esquema = z
  .object({
    PROVEDOR: z.preprocess(vazioComoAusente, z.enum(["ollama", "openai"]).default("ollama")),
    OPENAI_API_KEY: z.preprocess(vazioComoAusente, z.string().optional()),
    OPENAI_MODELO: texto("gpt-6-luna"),
    OPENAI_MODELO_EMBEDDINGS: texto("text-embedding-3-small"),
    OLLAMA_URL: texto("http://127.0.0.1:11434"),
    OLLAMA_MODELO: texto("qwen3.5:4b"),
    OLLAMA_MODELO_EMBEDDINGS: texto("bge-m3"),
    WEAVIATE_HOST: texto("127.0.0.1"),
    WEAVIATE_PORT: inteiro(8090),
    WEAVIATE_GRPC_PORT: inteiro(50061),
    BUSCA_LIMITE: inteiro(6),
    BUSCA_SIMILARIDADE_MINIMA: z.preprocess(
      vazioComoAusente,
      z.coerce.number().min(0).max(1).optional(),
    ),
    HOST: texto("127.0.0.1"),
    PORT: inteiro(3000),
    BANCO: texto("data/analises.sqlite"),
    TEMPO_LIMITE_ANALISE_MS: inteiro(240_000),
    LOG_LEVEL: z.preprocess(
      vazioComoAusente,
      z.enum(["debug", "info", "warn", "error", "silent"]).default("info"),
    ),
  })
  .refine((env) => env.PROVEDOR !== "openai" || env.OPENAI_API_KEY, {
    path: ["OPENAI_API_KEY"],
    message: "é obrigatória quando PROVEDOR=openai",
  });

export type Ambiente = z.infer<typeof esquema>;

export function lerAmbiente(origem: Record<string, string | undefined> = process.env): Ambiente {
  const resultado = esquema.safeParse(origem);
  if (resultado.success) return resultado.data;
  const problemas = resultado.error.issues.map((i) => `- ${i.path.join(".")}: ${i.message}`);
  throw new Error(`Configuração inválida:\n${problemas.join("\n")}`);
}
