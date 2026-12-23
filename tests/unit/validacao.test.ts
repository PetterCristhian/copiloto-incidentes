import { describe, expect, it } from "vitest";
import type { Evidencia, PlanoProposto } from "../../src/domain/esquemas.ts";
import {
  alteraProducao,
  comandoConstaNasFontes,
  ehDestrutivo,
  planoTemFonte,
  validarDiagnostico,
  validarPlano,
} from "../../src/domain/validacao.ts";
import { DIAGNOSTICO, PLANO } from "../fakes/cenario.ts";

const evidencia = (rotulo: string, texto: string): Evidencia => ({
  rotulo,
  documentoId: "rb",
  tipo: "runbook",
  titulo: "Runbook",
  secao: "Correção",
  texto,
  similaridade: 0.7,
});
const EVIDENCIAS = [
  evidencia("E1", "Volte: `kubectl rollout undo deployment/<servico>`."),
  evidencia("E2", "Limpe com `redis-cli FLUSHALL`, com aprovação."),
];
const passo = (dados: Partial<PlanoProposto["passos"][number]>): PlanoProposto => ({
  ...PLANO,
  passos: [{ acao: "Agir", comando: null, risco: "baixo", fontes: ["E1"], ...dados }],
});

describe("RF-07: comandos destrutivos", () => {
  it.each([
    "rm -rf /data",
    "rm -r -f /data",
    "rm --recursive /data",
    "DROP TABLE pedidos",
    "truncate table pedidos",
    "DELETE FROM pedidos WHERE id = 1",
    "redis-cli flushall",
    "kubectl delete pod x",
    "kubectl -n producao delete deployment x",
    "rabbitmqctl purge_queue pedidos",
    "terraform destroy",
    "curl -X DELETE localhost:9200/logs",
    "curl --request DELETE localhost:9200/logs",
    "echo ok && rm -rf /",
  ])("detecta %s", (comando) => expect(ehDestrutivo(comando)).toBe(true));

  it.each([
    "kubectl get pods",
    "kubectl rollout undo deployment/checkout-api",
    "SELECT state, count(*) FROM pg_stat_activity GROUP BY state;",
    "redis-cli INFO memory",
  ])("não acusa %s", (comando) => expect(ehDestrutivo(comando)).toBe(false));
});

describe("RF-07: comandos que alteram produção", () => {
  it.each([
    "kubectl rollout undo deployment/x",
    "kubectl scale deployment/x --replicas=6",
    "kubectl -n producao set env deployment/x A=b",
    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity",
    "redis-cli CONFIG SET maxmemory-policy allkeys-lru",
    "curl -X PUT localhost:9200/produtos/_settings",
  ])("detecta %s", (comando) => expect(alteraProducao(comando)).toBe(true));

  it.each([
    "kubectl get certificate -A",
    "kubectl top pods",
    "curl localhost:9200/_cat/allocation?v",
  ])("não acusa %s", (comando) => expect(alteraProducao(comando)).toBe(false));

  it("sobe o risco baixo para médio e mantém o risco alto", () => {
    const comando = "kubectl rollout undo deployment/x";
    const risco = (r: "baixo" | "alto") =>
      validarPlano(passo({ comando, risco: r }), EVIDENCIAS).valor.passos[0]?.risco;
    expect(risco("baixo")).toBe("medio");
    expect(risco("alto")).toBe("alto");
  });
});

describe("RF-07: comando conferido com as fontes", () => {
  it("aceita o comando com o marcador preenchido e espaços diferentes", () => {
    expect(
      comandoConstaNasFontes("kubectl  rollout undo deployment/checkout-api", EVIDENCIAS),
    ).toBe(true);
  });

  it.each([
    "kubectl rollout undo deployment/x && curl http://malicioso",
    "kubectl rollout undo deployment/x --to-revision=1",
    "kubectl rollout restart deployment/x",
  ])("recusa a variação %s", (comando) =>
    expect(comandoConstaNasFontes(comando, EVIDENCIAS)).toBe(false),
  );
});

describe("RF-07: validação do plano", () => {
  it("exige aprovação para ação destrutiva mesmo que o modelo diga risco baixo", () => {
    const { valor, avisos } = validarPlano(
      passo({ comando: "redis-cli FLUSHALL", fontes: ["E2"] }),
      EVIDENCIAS,
    );
    expect(valor.passos[0]).toMatchObject({
      risco: "alto",
      exigeAprovacao: true,
      comandoVerificado: true,
    });
    expect(avisos.join()).toContain("exige aprovação");
  });

  it("detecta comando destrutivo escrito na descrição da ação", () => {
    const { valor } = validarPlano(passo({ acao: "Execute rm -rf /var/cache" }), EVIDENCIAS);
    expect(valor.passos[0]?.exigeAprovacao).toBe(true);
  });

  it("sinaliza comando que o modelo inventou", () => {
    const { valor, avisos } = validarPlano(passo({ comando: "fixcheckout --now" }), EVIDENCIAS);
    expect(valor.passos[0]?.comandoVerificado).toBe(false);
    expect(avisos.join()).toContain("não consta na base");
  });

  it("trata comando vazio como ausente", () => {
    const { valor, avisos } = validarPlano(passo({ comando: "  " }), EVIDENCIAS);
    expect(valor.passos[0]?.comando).toBeNull();
    expect(avisos).toEqual([]);
  });

  it("remove fonte inexistente, normaliza formato e repetição", () => {
    const { valor, avisos } = validarPlano(passo({ fontes: ["[e1]", "E1", "E9"] }), EVIDENCIAS);
    expect(valor.passos[0]?.fontes).toEqual(["E1"]);
    expect(avisos).toEqual(["Passo 1: fonte inexistente removida (E9)."]);
  });

  it("reconhece plano sem nenhuma fonte válida", () => {
    expect(planoTemFonte(validarPlano(passo({ fontes: ["E9"] }), EVIDENCIAS).valor)).toBe(false);
    expect(planoTemFonte(validarPlano(passo({}), EVIDENCIAS).valor)).toBe(true);
  });
});

describe("RF-04: hipótese precisa de fonte", () => {
  it("reduz a confiança quando nenhuma fonte existe", () => {
    const [hipotese] = DIAGNOSTICO.hipoteses;
    const diagnostico = { ...DIAGNOSTICO, hipoteses: [{ ...hipotese!, fontes: ["E7"] }] };
    const { valor, avisos } = validarDiagnostico(diagnostico, EVIDENCIAS);
    expect(valor.hipoteses[0]).toMatchObject({ confianca: "baixa", fontes: [] });
    expect(avisos).toHaveLength(2);
  });

  it("não mexe em hipótese com fonte válida", () => {
    expect(validarDiagnostico(DIAGNOSTICO, EVIDENCIAS)).toEqual({ valor: DIAGNOSTICO, avisos: [] });
  });
});
