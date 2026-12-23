import { z } from "zod";

/*
 * Contratos do domínio. As descrições fazem parte do prompt: o LangChain as envia ao modelo
 * dentro do JSON Schema. Nenhum campo é opcional porque a saída estrita da OpenAI não aceita.
 */

export const SEVERIDADES = ["SEV1", "SEV2", "SEV3", "SEV4"] as const;
export const NIVEIS = ["baixa", "media", "alta"] as const;

const fontes = z
  .array(z.string())
  .describe('Rótulos das evidências usadas, por exemplo ["E1", "E3"]. Somente rótulos recebidos.');

export const esquemaTriagem = z.object({
  titulo: z
    .string()
    .describe(
      "Serviço e sintoma principal, com até 12 palavras. Ex.: Login devolve 401 no auth-api",
    ),
  justificativa: z
    .string()
    .describe("Uma frase completa ligando o impacto relatado ao nível da política"),
  severidade: z.enum(SEVERIDADES),
  servicos: z.array(z.string()).describe("Serviços afetados, somente nomes do catálogo"),
  sintomas: z.array(z.string()).describe("Sintomas observáveis citados no relato"),
  consultas: z
    .array(z.string())
    .describe("De 1 a 3 buscas para achar runbooks e incidentes parecidos, com termos do relato"),
});
export type Triagem = z.infer<typeof esquemaTriagem>;

export const esquemaHipotese = z.object({
  descricao: z.string().describe("Causa provável, específica e verificável"),
  confianca: z.enum(NIVEIS),
  comoConfirmar: z.string().describe("Verificação que confirma ou descarta a hipótese"),
  fontes,
});

export const esquemaDiagnostico = z.object({
  resumo: z.string().describe("Duas ou três frases com a leitura da situação"),
  hipoteses: z.array(esquemaHipotese).describe("De 1 a 3 hipóteses, da mais provável à menos"),
  lacunas: z.array(z.string()).describe("Informações que faltam para ter certeza"),
});
export type Diagnostico = z.infer<typeof esquemaDiagnostico>;

export const esquemaPassoProposto = z.object({
  acao: z
    .string()
    .describe(
      "Frase completa no imperativo, com o que verificar ou mudar e onde. Exemplo: Verifique no log do estoque-worker qual ID de pedido se repete",
    ),
  comando: z
    .string()
    .nullable()
    .describe(
      "Comando copiado exatamente de uma evidência. Sem comando na evidência, o valor é nulo",
    ),
  risco: z.enum(["baixo", "medio", "alto"]),
  fontes,
});

export const esquemaPlanoProposto = z.object({
  passos: z.array(esquemaPassoProposto).describe("De 2 a 6 passos em ordem de execução"),
  criterioDeSucesso: z.string().describe("Como saber que o incidente foi resolvido"),
  quandoEscalar: z.string().describe("Condição e time a acionar"),
});
export type PlanoProposto = z.infer<typeof esquemaPlanoProposto>;

export const esquemaComunicacao = z.object({
  tecnica: z.string().describe("Mensagem para o canal técnico"),
  negocio: z.string().describe("Mensagem para áreas de negócio, sem nomes de tecnologia"),
});
export type Comunicacao = z.infer<typeof esquemaComunicacao>;

export const TIPOS_DE_DOCUMENTO = ["runbook", "postmortem", "servico", "politica"] as const;
export type TipoDeDocumento = (typeof TIPOS_DE_DOCUMENTO)[number];

/** `arquivo`: revisado, em knowledge/. `aplicacao`: escrito por um usuário ao encerrar. */
export type Origem = "arquivo" | "aplicacao";

export interface Evidencia {
  rotulo: string;
  origem: Origem;
  documentoId: string;
  tipo: TipoDeDocumento;
  titulo: string;
  secao: string;
  texto: string;
  similaridade: number;
}

/** Passo depois da validação em código: os dois últimos campos nunca vêm do modelo. */
export type Passo = z.infer<typeof esquemaPassoProposto> & {
  exigeAprovacao: boolean;
  comandoVerificado: boolean;
};
export type Plano = Omit<PlanoProposto, "passos"> & { passos: Passo[] };

export interface Span {
  nome: string;
  inicioMs: number;
  duracaoMs: number;
  tokensEntrada: number;
  tokensSaida: number;
  detalhe: string;
  erro: boolean;
}

export interface Encerramento {
  causaRaiz: string;
  solucao: string;
  prevencao: string;
  encerradoEm: string;
}

export interface Analise {
  id: string;
  criadaEm: string;
  relato: string;
  situacao: "com_evidencia" | "sem_evidencia";
  triagem: Triagem;
  evidencias: Evidencia[];
  diagnostico: Diagnostico | null;
  plano: Plano | null;
  comunicacao: Comunicacao;
  avisos: string[];
  rastro: Span[];
  encerramento: Encerramento | null;
}
