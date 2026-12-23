import { fileURLToPath } from "node:url";
import estaticos from "@fastify/static";
import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import type { ErroDeAplicacao } from "../domain/erros.ts";
import { traduzirErro, type DependenciasDaApi } from "./http.ts";
import { registrarRotasDeAnalise } from "./rotas-de-analise.ts";
import { registrarRotasDeOperacao } from "./rotas-de-operacao.ts";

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
