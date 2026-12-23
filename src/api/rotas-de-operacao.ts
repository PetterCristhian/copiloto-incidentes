import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { TIPOS_DE_DOCUMENTO } from "../domain/esquemas.ts";
import { mascararSegredos } from "../domain/privacidade.ts";
import { validarEntrada, type DependenciasDaApi } from "./http.ts";

const consulta = z.object({
  q: z
    .string({ error: "Informe a busca no parâmetro q." })
    .trim()
    .min(3, "A busca precisa de pelo menos 3 caracteres.")
    .max(500, "A busca aceita até 500 caracteres."),
  tipo: z.enum(TIPOS_DE_DOCUMENTO, { error: "Tipo de documento desconhecido." }).optional(),
});

export function registrarRotasDeOperacao(app: FastifyInstance, deps: DependenciasDaApi): void {
  const { base, metricas } = deps;

  app.get("/api/conhecimento/busca", async (req) => {
    const { q, tipo } = validarEntrada(consulta, req.query);
    return base.buscar(mascararSegredos(q), tipo && { tipos: [tipo] });
  });

  app.get("/health", async () => ({ situacao: "ok" }));

  app.get("/health/ready", async (_req, resposta) => {
    const pronta = await base.pronta().catch(() => false);
    return resposta.status(pronta ? 200 : 503).send({ weaviate: pronta ? "ok" : "fora do ar" });
  });

  app.get("/metrics", async (_req, resposta) =>
    resposta.type(metricas.registro.contentType).send(await metricas.registro.metrics()),
  );
}
