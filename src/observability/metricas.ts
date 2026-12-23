import { collectDefaultMetrics, Counter, Histogram, Registry } from "prom-client";

export function criarMetricas() {
  const registro = new Registry();
  const registers = [registro];
  collectDefaultMetrics({ register: registro });
  return {
    registro,
    analises: new Counter({
      name: "copiloto_analises_total",
      help: "Análises por resultado: com_evidencia, sem_evidencia ou erro",
      labelNames: ["resultado"],
      registers,
    }),
    etapa: new Histogram({
      name: "copiloto_etapa_duracao_segundos",
      help: "Duração de cada etapa do grafo",
      labelNames: ["etapa"],
      buckets: [0.05, 0.25, 1, 2.5, 5, 10, 20, 40, 80],
      registers,
    }),
    chamadaLlm: new Histogram({
      name: "copiloto_llm_duracao_segundos",
      help: "Duração das chamadas ao modelo por expert",
      labelNames: ["expert", "resultado"],
      buckets: [0.5, 1, 2.5, 5, 10, 20, 40, 80],
      registers,
    }),
    tokens: new Counter({
      name: "copiloto_llm_tokens_total",
      help: "Tokens por expert e sentido (entrada ou saida)",
      labelNames: ["expert", "sentido"],
      registers,
    }),
    avisos: new Counter({
      name: "copiloto_avisos_validacao_total",
      help: "Correções e alertas gerados pela validação em código",
      registers,
    }),
    similaridade: new Histogram({
      name: "copiloto_busca_similaridade",
      help: "Maior similaridade das evidências de cada análise",
      buckets: [0.3, 0.4, 0.5, 0.55, 0.6, 0.65, 0.7, 0.8, 0.9],
      registers,
    }),
  };
}
export type Metricas = ReturnType<typeof criarMetricas>;
