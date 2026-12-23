import type { FastifyError } from "fastify";
import type { Logger } from "pino";
import type { z } from "zod";
import { ErroDeAplicacao } from "../domain/erros.ts";
import type { Metricas } from "../observability/metricas.ts";
import type { Analisador } from "../orchestration/analisador.ts";
import type { Encerrador } from "../orchestration/encerramento.ts";
import type { BaseDeConhecimento } from "../rag/base-de-conhecimento.ts";
import type { RepositorioDeAnalises } from "../storage/repositorio.ts";

export interface DependenciasDaApi {
  analisar: Analisador;
  encerrar: Encerrador;
  base: BaseDeConhecimento;
  repositorio: RepositorioDeAnalises;
  metricas: Metricas;
  log: Logger;
}

export function validarEntrada<T>(esquema: z.ZodType<T>, dados: unknown): T {
  const resultado = esquema.safeParse(dados ?? {});
  if (resultado.success) return resultado.data;
  throw new ErroDeAplicacao(400, resultado.error.issues[0]?.message ?? "Dados inválidos.");
}

/** Erros previstos mostram a própria mensagem; os demais ficam só no log. */
export function traduzirErro(erro: unknown): { status: number; mensagem: string } {
  if (erro instanceof ErroDeAplicacao) return { status: erro.status, mensagem: erro.message };
  const status = (erro as Partial<FastifyError>).statusCode ?? 500;
  if (status < 500) return { status, mensagem: (erro as Error).message };
  return { status: 500, mensagem: "Erro interno. Consulte os logs do servidor." };
}
