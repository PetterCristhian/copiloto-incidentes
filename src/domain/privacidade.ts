const REGRAS: { padrao: RegExp; troca: string }[] = [
  {
    padrao: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
    troca: "[CHAVE_PRIVADA]",
  },
  { padrao: /\beyJ[\w-]+\.[\w-]+\.[\w-]*/g, troca: "[TOKEN]" },
  { padrao: /\b(Bearer|Basic)\s+[\w.~+/=-]{8,}/gi, troca: "$1 [TOKEN]" },
  { padrao: /\b(?:sk|pk|ghp|gho|xox[abp])[-_][\w-]{10,}/g, troca: "[TOKEN]" },
  { padrao: /\bAKIA[0-9A-Z]{16}\b/g, troca: "[TOKEN]" },
  // Credencial dentro de URL: postgres://usuario:senha@host
  { padrao: /(\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@]+:)[^\s@]+@/gi, troca: "$1[SENHA]@" },
  {
    padrao:
      /\b([\w-]*(?:senha|password|passwd|pwd|secret|token|api[_-]?key))(["']?\s*[:=]\s*["']?)[^\s"',;[]+/gi,
    troca: "$1$2[SEGREDO]",
  },
  { padrao: /\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g, troca: "[EMAIL]" },
  { padrao: /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, troca: "[CPF]" },
  { padrao: /\b(?:\d{4}[ -]){3}\d{4}\b/g, troca: "[CARTAO]" },
];

/** RNF-01: remove segredos e dados pessoais antes de o texto ir para modelo, banco ou log. */
export function mascararSegredos(texto: string): string {
  return REGRAS.reduce((atual, { padrao, troca }) => atual.replace(padrao, troca), texto);
}
