/** Nomes que sempre guardam segredo, com sufixo opcional: SECRET_KEY, DATABASE_PASS, apiKey. */
const NOME_SECRETO =
  "[\\w-]{0,40}(?:senha|password|passwd|passphrase|pwd|secret|api[_-]?key|access[_-]?key|private[_-]?key|(?<![a-z])pass)(?:[_-][\\w-]{0,40}|key)?";
const SEPARADOR = String.raw`\\?["']?\s*[:=]\s*`;
/** Valor entre aspas vai até a aspa final, mesmo com espaços; sem aspas, até o espaço. */
const VALOR = String.raw`(?:\\"[^"\\\n]*\\"|"[^"\n]*"|'[^'\n]*'|[^\s"'&}]+)`;

type Troca = string | ((trecho: string, ...grupos: string[]) => string);

const REGRAS: { padrao: RegExp; troca: Troca }[] = [
  // Sem o END, a chave foi cortada no log: mascara até o fim do texto.
  {
    padrao: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
    troca: "[CHAVE_PRIVADA]",
  },
  { padrao: /\beyJ[\w-]+\.[\w-]+\.[\w-]*/g, troca: "[TOKEN]" },
  {
    padrao:
      /\b(authorization\\?["']?\s*[:=]\s*\\?["']?)(?:(?:bearer|basic|token|digest|apikey)\s+)?[^\s"'\\]+/gi,
    troca: "$1[TOKEN]",
  },
  { padrao: /\b(bearer)\s+[\w.~+/=-]{8,}/gi, troca: "$1 [TOKEN]" },
  { padrao: /\b(Basic)\s+(?=\S*\d)[A-Za-z0-9+/]{8,}={0,2}/g, troca: "$1 [TOKEN]" },
  {
    padrao: /\b(?:(?:sk|pk|rk|xox[abprs]|glpat)[-_]|gh[pousr]_|github_pat_|AIza|AKIA)[\w-]{10,}/g,
    troca: "[TOKEN]",
  },
  // Credencial em URL: postgres://usuario:senha@host, com usuário opcional e "@" na senha.
  { padrao: /(\b[a-z][a-z0-9+.-]{0,30}:\/\/[^\s:/?#@]*:)[^\s/?#]+@/gi, troca: "$1[SENHA]@" },
  {
    padrao: new RegExp(`(?<![\\w-])(${NOME_SECRETO}${SEPARADOR})(${VALOR})`, "gi"),
    troca: (_trecho, prefixo = "", valor = "") => {
      const aspa = /^\\?["']/.exec(valor)?.[0] ?? "";
      return `${prefixo}${aspa}[SEGREDO]${aspa}`;
    },
  },
  // "token: expired" é sintoma; só mascara valor longo ou com número.
  {
    padrao:
      /\b([\w-]{0,40}token\\?["']?\s*[:=]\s*\\?["']?)(?!\[)(?:(?=[^\s"']*\d)[^\s"'\\&]{6,}|[^\s"'\\&]{16,})/gi,
    troca: "$1[SEGREDO]",
  },
  {
    padrao: /(\s--?(?:password|passwd|pass|senha|secret|token|api-key)\s+)(?!-)\S+/gi,
    troca: "$1[SEGREDO]",
  },
  { padrao: /\b((?:senha|password)\s+(?:é|eh|era|is)\s+)(?=\S*\d)\S+/gi, troca: "$1[SEGREDO]" },
  { padrao: /\b[\w.+-]{1,64}@[\w-]+(?:\.[\w-]+)+\b/g, troca: "[EMAIL]" },
  { padrao: /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, troca: "[CPF]" },
  // Sem pontuação, os dígitos verificadores separam CPF e cartão de um número de pedido.
  { padrao: /\b\d{11}\b/g, troca: (n) => (cpfValido(n) ? "[CPF]" : n) },
  { padrao: /\b\d(?:[ -]?\d){12,18}\b/g, troca: (n) => (cartaoValido(n) ? "[CARTAO]" : n) },
];

function cpfValido(cpf: string): boolean {
  const digitos = [...cpf].map(Number);
  if (new Set(digitos).size === 1) return false;
  const verificador = (tamanho: number) => {
    const soma = digitos.slice(0, tamanho).reduce((s, d, i) => s + d * (tamanho + 1 - i), 0);
    return ((soma * 10) % 11) % 10;
  };
  return verificador(9) === digitos[9] && verificador(10) === digitos[10];
}

/** Algoritmo de Luhn. */
function cartaoValido(numero: string): boolean {
  const digitos = [...numero.replace(/\D/g, "")].reverse().map(Number);
  const soma = digitos.reduce((s, d, i) => {
    const valor = i % 2 === 1 ? d * 2 : d;
    return s + (valor > 9 ? valor - 9 : valor);
  }, 0);
  return soma % 10 === 0;
}

/** RNF-01: remove segredos e dados pessoais antes de o texto ir para modelo, banco ou log. */
export function mascararSegredos(texto: string): string {
  return REGRAS.reduce(
    (atual, { padrao, troca }) =>
      typeof troca === "string" ? atual.replace(padrao, troca) : atual.replace(padrao, troca),
    texto,
  );
}
