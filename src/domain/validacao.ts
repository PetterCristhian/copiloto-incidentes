import { comandosNoTexto, ehDestrutivo, ehRollback, ehSomenteLeitura } from "./comandos.ts";
import type {
  Comunicacao,
  Diagnostico,
  Evidencia,
  Passo,
  Plano,
  PlanoProposto,
} from "./esquemas.ts";

type Hipotese = Diagnostico["hipoteses"][number];

/** Resultado de uma regra: o valor corrigido e os avisos do que foi mudado. */
export interface Validado<T> {
  valor: T;
  avisos: string[];
}

const TAMANHO_MAXIMO_DO_COMANDO = 500;
const MAXIMO_DE_MARCADORES = 3;

const semEspacosExtras = (texto: string) => texto.replace(/\s+/g, " ").trim();
const escaparRegex = (texto: string) => texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Transforma "kubectl get <servico>" em expressão; marcador aceita só um nome simples. */
function modeloDoComando(trecho: string): RegExp | null {
  const partes = semEspacosExtras(trecho).split(/<\w+>/);
  // Muitos marcadores, ou marcadores colados, deixariam a expressão lenta demais.
  const colados = partes.slice(1, -1).some((parte) => parte === "");
  if (partes.length - 1 > MAXIMO_DE_MARCADORES || colados) return null;
  return new RegExp(`^${partes.map(escaparRegex).join("[\\w-]+")}$`);
}

/**
 * Um comando é verificado quando aparece entre crases em um documento revisado (`arquivo`).
 * Postmortem criado pela aplicação não conta: qualquer usuário poderia validar um comando.
 */
export function comandoConstaNasFontes(comando: string, evidencias: Evidencia[]): boolean {
  const alvo = semEspacosExtras(comando);
  if (alvo.length > TAMANHO_MAXIMO_DO_COMANDO) return false;
  return evidencias
    .filter((evidencia) => evidencia.origem === "arquivo")
    .flatMap((evidencia) => [...evidencia.texto.matchAll(/`([^`]+)`/g)])
    .some(([, trecho = ""]) => modeloDoComando(trecho)?.test(alvo) ?? false);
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

const avisoDeFonte = (onde: string, invalidas: string[]) =>
  invalidas.length > 0 ? [`${onde}: fonte inexistente removida (${invalidas.join(", ")}).`] : [];

/** Textos livres também citam fontes e comandos; aqui eles recebem as mesmas regras. */
function revisarTexto(onde: string, texto: string, evidencias: Evidencia[]): Validado<string> {
  const citadas = texto.match(/\bE\d{1,2}\b/g) ?? [];
  const { invalidas } = separarFontes(citadas, evidencias);
  const avisos = avisoDeFonte(onde, invalidas);
  if (ehDestrutivo(texto)) {
    avisos.push(`${onde}: menciona ação destrutiva, não execute sem aprovação de outra pessoa.`);
  }
  const valor = invalidas.reduce(
    (atual, rotulo) =>
      atual.replace(new RegExp(`\\[?\\b${rotulo}\\b\\]?`, "g"), "[fonte removida]"),
    texto,
  );
  return { valor, avisos };
}

export function validarDiagnostico(
  diagnostico: Diagnostico,
  evidencias: Evidencia[],
): Validado<Diagnostico> {
  const resumo = revisarTexto("Resumo do diagnóstico", diagnostico.resumo, evidencias);
  const avisos = [...resumo.avisos];
  const hipoteses = diagnostico.hipoteses.map((hipotese, i) => {
    const onde = `Hipótese ${i + 1}`;
    const { validas, invalidas } = separarFontes(hipotese.fontes, evidencias);
    const descricao = revisarTexto(onde, hipotese.descricao, evidencias);
    const comoConfirmar = revisarTexto(onde, hipotese.comoConfirmar, evidencias);
    avisos.push(...avisoDeFonte(onde, invalidas), ...descricao.avisos, ...comoConfirmar.avisos);
    if (validas.length === 0) {
      avisos.push(`${onde}: sem fonte na base, confiança reduzida para baixa.`);
    }
    const anteriores = evidencias
      .filter((e) => e.tipo === "postmortem" && validas.includes(e.rotulo))
      .map((e) => e.rotulo);
    if (anteriores.length > 0) {
      avisos.push(
        `${onde}: apoia-se em incidente anterior (${anteriores.join(", ")}); confirme se os detalhes valem para o caso atual.`,
      );
    }
    return {
      descricao: descricao.valor,
      comoConfirmar: comoConfirmar.valor,
      fontes: validas,
      confianca: limitarConfianca(hipotese.confianca, validas.length, anteriores.length),
    };
  });
  const lacunas = diagnostico.lacunas.map((l) => revisarTexto("Lacuna", l, evidencias).valor);
  return { valor: { resumo: resumo.valor, hipoteses, lacunas }, avisos };
}

/** O modelo tende a atribuir ao caso atual detalhes de um caso antigo; por isso o teto em média. */
function limitarConfianca(
  confianca: Hipotese["confianca"],
  fontes: number,
  anteriores: number,
): Hipotese["confianca"] {
  if (fontes === 0) return "baixa";
  return anteriores > 0 && confianca === "alta" ? "media" : confianca;
}

function validarPasso(
  passo: PlanoProposto["passos"][number],
  onde: string,
  evidencias: Evidencia[],
): Validado<Passo> {
  const { validas, invalidas } = separarFontes(passo.fontes, evidencias);
  const avisos = avisoDeFonte(onde, invalidas);
  if (validas.length === 0) avisos.push(`${onde}: sem fonte na base, confira antes de executar.`);

  const comando = limparComando(passo.comando);
  const destrutivo = ehDestrutivo(passo.acao) || (comando !== null && ehDestrutivo(comando));
  const comandoVerificado = comando !== null && comandoConstaNasFontes(comando, evidencias);
  if (destrutivo) avisos.push(`${onde}: ação destrutiva, exige aprovação de outra pessoa.`);
  if (comando && !comandoVerificado) {
    avisos.push(`${onde}: comando não consta na base de conhecimento, confira antes de usar.`);
  }

  const risco = calcularRisco(passo, comando, destrutivo);
  return {
    valor: {
      ...passo,
      comando,
      fontes: validas,
      risco,
      exigeAprovacao: risco === "alto",
      comandoVerificado,
    },
    avisos,
  };
}

function calcularRisco(
  { acao, risco }: PlanoProposto["passos"][number],
  comando: string | null,
  destrutivo: boolean,
): Passo["risco"] {
  if (destrutivo) return "alto";
  const comandos = [...comandosNoTexto(acao), ...(comando ? [comando] : [])];
  const alteracoes = comandos.filter((c) => !ehSomenteLeitura(c));
  if (alteracoes.length === 0) return risco;
  // A política de mudanças emergenciais dispensa aprovação para voltar a versão.
  if (alteracoes.every(ehRollback)) return "medio";
  return risco === "baixo" ? "medio" : risco;
}

/** Modelos pequenos às vezes escrevem a palavra "null" em vez de deixar o campo nulo. */
function limparComando(comando: string | null): string | null {
  const limpo = comando?.trim().replace(/^`+|`+$/g, "") ?? "";
  return /^(?:|null|none|nenhum|n\/a|-)$/i.test(limpo) ? null : limpo;
}

export function validarPlano(plano: PlanoProposto, evidencias: Evidencia[]): Validado<Plano> {
  const passos = plano.passos.map((p, i) => validarPasso(p, `Passo ${i + 1}`, evidencias));
  const criterio = revisarTexto("Critério de sucesso", plano.criterioDeSucesso, evidencias);
  const escalar = revisarTexto("Quando escalar", plano.quandoEscalar, evidencias);
  return {
    valor: {
      passos: passos.map((p) => p.valor),
      criterioDeSucesso: criterio.valor,
      quandoEscalar: escalar.valor,
    },
    avisos: [...passos, criterio, escalar].flatMap((r) => r.avisos),
  };
}

export function validarComunicacao(
  comunicacao: Comunicacao,
  evidencias: Evidencia[],
): Validado<Comunicacao> {
  const tecnica = revisarTexto("Mensagem técnica", comunicacao.tecnica, evidencias);
  const negocio = revisarTexto("Mensagem de negócio", comunicacao.negocio, evidencias);
  return {
    valor: { tecnica: tecnica.valor, negocio: negocio.valor },
    avisos: [...tecnica.avisos, ...negocio.avisos],
  };
}

export const planoTemFonte = (plano: Plano): boolean =>
  plano.passos.some((p) => p.fontes.length > 0);
