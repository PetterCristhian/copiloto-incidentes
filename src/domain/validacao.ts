import type { Diagnostico, Evidencia, Passo, Plano, PlanoProposto } from "./esquemas.ts";

/** Resultado de uma regra: o valor corrigido e os avisos do que foi mudado. */
export interface Validado<T> {
  valor: T;
  avisos: string[];
}

const COMANDOS_DESTRUTIVOS: RegExp[] = [
  /\brm\s+(?:-\S+\s+)*-(?:\w*[rf]|-recursive|-force)/i,
  /\b(?:drop|truncate)\s+(?:table|database|schema|index|\w+)/i,
  /\bdelete\s+from\b/i,
  /\bflush(?:all|db)\b/i,
  /\bkubectl\s+(?:\S+\s+)*?delete\b/i,
  /\bpurge_queue\b|\bdelete_queue\b/i,
  /\bterraform\s+(?:\S+\s+)*?destroy\b/i,
  /\bcurl\b.*(?:-X\s*|--request[\s=]+)DELETE\b/i,
  /\bgit\s+push\b.*(?:--force|\s-f\b)/i,
  /\b(?:mkfs|dd\s+if=|shutdown|reboot)\b/i,
  /\bdocker\s+(?:system|volume)\s+(?:prune|rm)\b/i,
];

/** Reversíveis, mas mudam o comportamento de produção: nunca são risco baixo. */
const COMANDOS_QUE_ALTERAM_PRODUCAO: RegExp[] = [
  /\bkubectl\s+(?:\S+\s+)*?(?:rollout\s+(?:undo|restart)|scale|set|create|apply|patch|edit|drain|cordon)\b/i,
  /\bpg_(?:terminate|cancel)_backend\b/i,
  /\bconfig\s+set\b/i,
  /\b(?:update|insert\s+into|alter)\s+\w+/i,
  /\bcurl\b.*(?:-X\s*|--request[\s=]+)(?:PUT|POST|PATCH)\b/i,
  /\bcmctl\s+renew\b/i,
  /\b(?:systemctl|service)\s+.*(?:re)?(?:start|stop)\b/i,
];

export function alteraProducao(comando: string): boolean {
  return COMANDOS_QUE_ALTERAM_PRODUCAO.some((padrao) => padrao.test(comando));
}

export function ehDestrutivo(comando: string): boolean {
  return COMANDOS_DESTRUTIVOS.some((padrao) => padrao.test(comando));
}

const normalizar = (texto: string) => texto.replace(/\s+/g, " ").trim();
const escaparRegex = (texto: string) => texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Um comando é verificado quando aparece entre crases em alguma evidência. Marcadores como
 * `<servico>` aceitam qualquer nome simples, sem espaço nem encadeamento de comandos.
 */
export function comandoConstaNasFontes(comando: string, evidencias: Evidencia[]): boolean {
  const alvo = normalizar(comando);
  return evidencias.some((evidencia) =>
    [...evidencia.texto.matchAll(/`([^`]+)`/g)].some(([, trecho = ""]) => {
      const partes = normalizar(trecho).split(/<\w+>/).map(escaparRegex);
      return new RegExp(`^${partes.join("[\\w.-]+")}$`).test(alvo);
    }),
  );
}

function separarFontes(citadas: string[], evidencias: Evidencia[]) {
  const existentes = new Set(evidencias.map((e) => e.rotulo));
  const unicas = [
    ...new Set(
      citadas.map((c) =>
        c
          .trim()
          .replace(/^\[|\]$/g, "")
          .toUpperCase(),
      ),
    ),
  ];
  return {
    validas: unicas.filter((c) => existentes.has(c)),
    invalidas: unicas.filter((c) => !existentes.has(c)),
  };
}

export function validarDiagnostico(
  diagnostico: Diagnostico,
  evidencias: Evidencia[],
): Validado<Diagnostico> {
  const avisos: string[] = [];
  const hipoteses = diagnostico.hipoteses.map((hipotese, i) => {
    const { validas, invalidas } = separarFontes(hipotese.fontes, evidencias);
    if (invalidas.length > 0) {
      avisos.push(`Hipótese ${i + 1}: fonte inexistente removida (${invalidas.join(", ")}).`);
    }
    if (validas.length > 0) return { ...hipotese, fontes: validas };
    avisos.push(`Hipótese ${i + 1}: sem fonte na base, confiança reduzida para baixa.`);
    return { ...hipotese, fontes: validas, confianca: "baixa" as const };
  });
  return { valor: { ...diagnostico, hipoteses }, avisos };
}

export function validarPlano(plano: PlanoProposto, evidencias: Evidencia[]): Validado<Plano> {
  const avisos: string[] = [];
  const passos = plano.passos.map((passo, i): Passo => {
    const numero = `Passo ${i + 1}`;
    const { validas, invalidas } = separarFontes(passo.fontes, evidencias);
    if (invalidas.length > 0) {
      avisos.push(`${numero}: fonte inexistente removida (${invalidas.join(", ")}).`);
    }
    const comando = passo.comando?.trim() || null;
    // A ação também é lida: o modelo pode descrever o comando no texto em vez de no campo.
    const destrutivo = ehDestrutivo(`${passo.acao}\n${comando ?? ""}`);
    const comandoVerificado = comando !== null && comandoConstaNasFontes(comando, evidencias);
    if (destrutivo) avisos.push(`${numero}: ação destrutiva, exige aprovação de outra pessoa.`);
    if (comando && !comandoVerificado) {
      avisos.push(`${numero}: comando não consta na base de conhecimento, confira antes de usar.`);
    }
    return {
      ...passo,
      comando,
      fontes: validas,
      risco: ajustarRisco(passo.risco, comando, destrutivo),
      exigeAprovacao: destrutivo || passo.risco === "alto",
      comandoVerificado,
    };
  });
  return { valor: { ...plano, passos }, avisos };
}

function ajustarRisco(risco: Passo["risco"], comando: string | null, destrutivo: boolean) {
  if (destrutivo) return "alto";
  return risco === "baixo" && comando && alteraProducao(comando) ? "medio" : risco;
}

export const planoTemFonte = (plano: Plano): boolean =>
  plano.passos.some((p) => p.fontes.length > 0);
