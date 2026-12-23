import type { ServerResponse } from "node:http";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ErroDeAplicacao } from "../domain/erros.ts";
import { traduzirErro, validarEntrada, type DependenciasDaApi } from "./http.ts";

const corpoDaAnalise = z.object({
  relato: z
    .string({ error: "Informe o relato do incidente." })
    .trim()
    .min(15, "Descreva o incidente com pelo menos 15 caracteres.")
    .max(8000, "O relato passa do limite de 8.000 caracteres."),
});
const campoDoEncerramento = z
  .string({ error: "Preencha causa raiz, solução e prevenção." })
  .trim()
  .min(5, "Causa raiz, solução e prevenção precisam de pelo menos 5 caracteres.")
  .max(3000, "Cada campo do encerramento aceita até 3.000 caracteres.");
const corpoDoEncerramento = z.object({
  causaRaiz: campoDoEncerramento,
  solucao: campoDoEncerramento,
  prevencao: campoDoEncerramento,
});

/** RNF-05: sem alguém esperando, a análise para de gastar tokens. */
function sinalDeDesconexao(saida: ServerResponse): AbortSignal {
  const cancelamento = new AbortController();
  saida.on("close", () => cancelamento.abort());
  return cancelamento.signal;
}

export function registrarRotasDeAnalise(app: FastifyInstance, deps: DependenciasDaApi): void {
  const { analisar, encerrar, repositorio } = deps;

  app.post("/api/analises", async (req, resposta) => {
    const { relato } = validarEntrada(corpoDaAnalise, req.body);
    const analise = await analisar(relato, { sinal: sinalDeDesconexao(resposta.raw) });
    return resposta.status(201).send(analise);
  });

  // RF-09: mesmo resultado, com o progresso enviado por Server-Sent Events.
  app.post("/api/analises/stream", async (req, resposta) => {
    const { relato } = validarEntrada(corpoDaAnalise, req.body);
    resposta.hijack();
    const saida = resposta.raw;
    const sinal = sinalDeDesconexao(saida);
    saida.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      "X-Accel-Buffering": "no",
    });
    const enviar = (evento: string, dados: unknown) => {
      if (!saida.destroyed) saida.write(`event: ${evento}\ndata: ${JSON.stringify(dados)}\n\n`);
    };
    try {
      const analise = await analisar(relato, {
        sinal,
        aoProgredir: (progresso) => enviar("etapa", progresso),
      });
      enviar("concluida", analise);
    } catch (erro) {
      enviar("erro", { erro: traduzirErro(erro).mensagem });
    }
    saida.end();
  });

  app.get("/api/analises", async () => repositorio.listar());

  app.get<{ Params: { id: string } }>("/api/analises/:id", async (req) => {
    const analise = repositorio.buscar(req.params.id);
    if (!analise) throw new ErroDeAplicacao(404, "Análise não encontrada.");
    return analise;
  });

  app.post<{ Params: { id: string } }>("/api/analises/:id/encerramento", async (req, resposta) => {
    const dados = validarEntrada(corpoDoEncerramento, req.body);
    return resposta.status(201).send(await encerrar(req.params.id, dados));
  });
}
