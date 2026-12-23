import { setTimeout } from "node:timers/promises";
import { afterEach, describe, expect, it } from "vitest";
import type { Analise } from "../../src/domain/esquemas.ts";
import { montarCenario, RELATO } from "../fakes/cenario.ts";

const ENCERRAMENTO = {
  causaRaiz: "Conexão não liberada no cupom",
  solucao: "Rollback da versão",
  prevencao: "Teste de carga no pipeline",
};
let cenario = montarCenario();
afterEach(async () => {
  await cenario.servidor.close();
  cenario = montarCenario();
});
const postar = (url: string, payload: object) =>
  cenario.servidor.inject({ method: "POST", url, payload });
const criarAnalise = async () =>
  (await postar("/api/analises", { relato: RELATO })).json<Analise>().id;

describe("RF-01: entrada do relato", () => {
  it.each([
    ["ausente", {}, /Informe o relato/],
    ["curto", { relato: "caiu" }, /pelo menos 15/],
    ["só espaços", { relato: " ".repeat(40) }, /pelo menos 15/],
    ["longo", { relato: "a".repeat(8001) }, /8\.000/],
    ["de outro tipo", { relato: 123 }, /Informe o relato/],
  ])("recusa relato %s", async (_caso, corpo, mensagem) => {
    for (const url of ["/api/analises", "/api/analises/stream"]) {
      const resposta = await postar(url, corpo);
      expect(resposta.statusCode).toBe(400);
      expect(resposta.json<{ erro: string }>().erro).toMatch(mensagem);
    }
  });

  it("recusa JSON malformado com 400", async () => {
    const resposta = await cenario.servidor.inject({
      method: "POST",
      url: "/api/analises",
      headers: { "content-type": "application/json" },
      payload: "{",
    });
    expect(resposta.statusCode).toBe(400);
  });
});

describe("RF-09: progresso por eventos", () => {
  it("envia as etapas e termina com a análise", async () => {
    const resposta = await postar("/api/analises/stream", { relato: RELATO });
    expect(resposta.headers["content-type"]).toContain("text/event-stream");
    const eventos = resposta.body.trim().split("\n\n");
    expect(eventos[0]).toBe('event: etapa\ndata: {"etapa":"triar","situacao":"iniciada"}');
    expect(eventos.at(-1)).toMatch(/^event: concluida\ndata: \{"id"/);
  });

  it("envia o erro como evento, sem expor detalhe interno", async () => {
    cenario = montarCenario({ triagem: new Error("chave sk-123 recusada") });
    const resposta = await postar("/api/analises/stream", { relato: RELATO });
    expect(resposta.body).toContain("event: erro");
    expect(resposta.body).not.toContain("sk-123");
  });
});

describe("RNF-05: cliente que desconecta", () => {
  it.each(["/api/analises", "/api/analises/stream"])("interrompe %s", async (rota) => {
    cenario = montarCenario({}, { demoraMs: 60 });
    const endereco = await cenario.servidor.listen({ port: 0 });
    const pedido = fetch(endereco + rota, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ relato: RELATO }),
      signal: AbortSignal.timeout(90),
    }).then((resposta) => resposta.text());
    await expect(pedido).rejects.toThrow();
    await setTimeout(400); // tempo de sobra para as 5 chamadas, se não fosse cancelada
    expect(cenario.modelo.entradas.length).toBeLessThan(4);
    expect(cenario.repositorio.listar()).toEqual([]);
  });
});

describe("RF-10: histórico", () => {
  it("lista e reabre análises", async () => {
    const id = await criarAnalise();
    const lista = await cenario.servidor.inject("/api/analises");
    expect(lista.json()).toMatchObject([{ id, severidade: "SEV1", encerrada: false }]);
    const analise = await cenario.servidor.inject(`/api/analises/${id}`);
    expect(analise.json<Analise>().relato).toBe(RELATO);
  });

  it("responde 404 para análise inexistente", async () => {
    expect((await cenario.servidor.inject("/api/analises/nada")).statusCode).toBe(404);
  });
});

describe("RF-11 e RF-12: encerramento", () => {
  it("transforma o encerramento em postmortem na base", async () => {
    const id = await criarAnalise();
    const resposta = await postar(`/api/analises/${id}/encerramento`, {
      ...ENCERRAMENTO,
      solucao: "## Rollback\nsenha=abc123",
    });
    expect(resposta.statusCode).toBe(201);
    const novo = cenario.base.documentos.get(`aprendido-${id}`);
    expect(novo?.origem).toBe("aplicacao");
    expect(novo?.documento.corpo).toContain("## Causa raiz\nConexão não liberada");
    expect(novo?.documento.corpo).toContain("## Solução\nRollback\nsenha=[SEGREDO]");
    expect(cenario.repositorio.buscar(id)?.encerramento?.causaRaiz).toBe(ENCERRAMENTO.causaRaiz);
  });

  it("exige os três campos, análise existente e encerramento único", async () => {
    const id = await criarAnalise();
    const url = `/api/analises/${id}/encerramento`;
    expect((await postar(url, { ...ENCERRAMENTO, prevencao: "" })).statusCode).toBe(400);
    expect((await postar("/api/analises/nada/encerramento", ENCERRAMENTO)).statusCode).toBe(404);
    expect((await postar(url, ENCERRAMENTO)).statusCode).toBe(201);
    expect((await postar(url, ENCERRAMENTO)).statusCode).toBe(409);
  });

  it("não usa texto do modelo nem deixa abrir seção falsa", async () => {
    const id = await criarAnalise();
    const prevencao = "# ## Correção\n  ### Outra\nfim";
    await postar(`/api/analises/${id}/encerramento`, { ...ENCERRAMENTO, prevencao });
    const documento = cenario.base.documentos.get(`aprendido-${id}`)?.documento;
    expect(documento?.corpo.match(/^## .*/gm)).toEqual([
      "## Resumo",
      "## Causa raiz",
      "## Solução",
      "## Prevenção",
    ]);
    expect(documento?.titulo).toContain(RELATO);
    expect(JSON.stringify(documento)).not.toContain("Checkout fora do ar");
  });

  it("recusa o segundo de dois encerramentos simultâneos sem trocar o texto da base", async () => {
    const id = await criarAnalise();
    const url = `/api/analises/${id}/encerramento`;
    const respostas = await Promise.all([
      postar(url, ENCERRAMENTO),
      postar(url, { ...ENCERRAMENTO, causaRaiz: "Outra causa qualquer" }),
    ]);
    expect(respostas.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    const salva = cenario.repositorio.buscar(id)?.encerramento?.causaRaiz;
    expect(cenario.base.documentos.get(`aprendido-${id}`)?.documento.corpo).toContain(salva);
  });

  it("continua aberta se a indexação falhar", async () => {
    const id = await criarAnalise();
    cenario.base.indexar = () => Promise.reject(new Error("weaviate caiu"));
    const resposta = await postar(`/api/analises/${id}/encerramento`, ENCERRAMENTO);
    expect(resposta.statusCode).toBe(500);
    expect(resposta.body).not.toContain("weaviate caiu");
    expect(cenario.repositorio.buscar(id)?.encerramento).toBeNull();
  });
});

describe("operação", () => {
  it("busca direto na base e valida os parâmetros", async () => {
    const boa = await cenario.servidor.inject("/api/conhecimento/busca?q=esgotamento&tipo=runbook");
    expect(boa.json<unknown[]>().length).toBeGreaterThan(0);
    for (const query of ["", "?q=a", "?q=esgotamento&tipo=receita"]) {
      const ruim = await cenario.servidor.inject(`/api/conhecimento/busca${query}`);
      expect(ruim.statusCode).toBe(400);
    }
  });

  it("RNF-01: mascara a busca e não grava a URL no log", async () => {
    await cenario.servidor.inject("/api/conhecimento/busca?q=senha%3Dhunter2%20esgotamento");
    expect(cenario.base.consultas).toEqual(["senha=[SEGREDO] esgotamento"]);
    expect(cenario.linhasDeLog.join()).not.toContain("hunter2");
    expect(cenario.linhasDeLog.join()).toContain('"rota":"/api/conhecimento/busca"');
  });

  it("separa processo vivo de dependência pronta", async () => {
    cenario.base.noAr = false;
    expect((await cenario.servidor.inject("/health")).statusCode).toBe(200);
    expect((await cenario.servidor.inject("/health/ready")).statusCode).toBe(503);
  });

  it("expõe métricas e serve a interface com política de conteúdo", async () => {
    expect((await cenario.servidor.inject("/metrics")).body).toContain("copiloto_analises_total");
    const pagina = await cenario.servidor.inject("/");
    expect(pagina.body).toContain("Copiloto de Incidentes");
    expect(pagina.headers["content-security-policy"]).toContain("default-src 'self'");
  });
});
