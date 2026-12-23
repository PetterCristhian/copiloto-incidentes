import { fileURLToPath } from "node:url";
import estaticos from "@fastify/static";
import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import type { Logger } from "pino";
import { ErroDeAplicacao } from "../domain/erros.ts";
import type { Metricas } from "../observability/metricas.ts";
import type { Analisador } from "../orchestration/analisador.ts";
import type { Encerrador } from "../orchestration/encerramento.ts";
import type { BaseDeConhecimento } from "../rag/base-de-conhecimento.ts";
import type { RepositorioDeAnalises } from "../storage/repositorio.ts";
import { registrarRotasDeAnalise } from "./rotas-de-analise.ts";
import { registrarRotasDeOperacao } from "./rotas-de-operacao.ts";

export interface DependenciasDaApi {
  analisar: Analisador;
  encerrar: Encerrador;
  base: BaseDeConhecimento;
  repositorio: RepositorioDeAnalises;
  metricas: Metricas;
  log: Logger;
}

export function criarServidor(deps: DependenciasDaApi): FastifyInstance {
  const app = Fastify({
    loggerInstance: deps.log,
    bodyLimit: 64 * 1024,
  }) as unknown as FastifyInstance;

  app.addHook("onSend", async (_req, resposta) => {
    resposta.header("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'");
    resposta.header("X-Content-Type-Options", "nosniff");
  });
  app.setErrorHandler((erro: FastifyError | ErroDeAplicacao, req, resposta) => {
    const { status, mensagem } = traduzirErro(erro);
    if (status >= 500) req.log.error({ err: erro }, "requisição falhou");
    return resposta.status(status).send({ erro: mensagem });
  });

  registrarRotasDeAnalise(app, deps);
  registrarRotasDeOperacao(app, deps);
  void app.register(estaticos, { root: fileURLToPath(new URL("../web", import.meta.url)) });
  return app;
}

/** Erros previstos mostram a própria mensagem; os demais ficam só no log. */
export function traduzirErro(erro: unknown): { status: number; mensagem: string } {
  if (erro instanceof ErroDeAplicacao) return { status: erro.status, mensagem: erro.message };
  const status = (erro as Partial<FastifyError>).statusCode ?? 500;
  if (status < 500) return { status, mensagem: (erro as Error).message };
  return { status: 500, mensagem: "Erro interno. Consulte os logs do servidor." };
}
