import { fileURLToPath } from "node:url";
import estaticos from "@fastify/static";
import Fastify, { LogController, type FastifyError, type FastifyInstance } from "fastify";
import type { ErroDeAplicacao } from "../domain/erros.ts";
import { traduzirErro, type DependenciasDaApi } from "./http.ts";
import { registrarRotasDeAnalise } from "./rotas-de-analise.ts";
import { registrarRotasDeOperacao } from "./rotas-de-operacao.ts";

export function criarServidor(deps: DependenciasDaApi): FastifyInstance {
  const app = Fastify({
    loggerInstance: deps.log,
    bodyLimit: 64 * 1024,
    // O log padrão grava a URL inteira, e a busca leva texto do usuário nela (RNF-01).
    logController: new LogController({ disableRequestLogging: true }),
  }) as unknown as FastifyInstance;

  app.addHook("onSend", async (_req, resposta) => {
    resposta.header("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'");
    resposta.header("X-Content-Type-Options", "nosniff");
  });
  app.addHook("onResponse", async (req, resposta) => {
    const { method: metodo, routeOptions } = req;
    const duracaoMs = Math.round(resposta.elapsedTime);
    req.log.info(
      { metodo, rota: routeOptions.url, status: resposta.statusCode, duracaoMs },
      "requisição atendida",
    );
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
