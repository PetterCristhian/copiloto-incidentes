import type { Triagem } from "../src/domain/esquemas.ts";

export interface Caso {
  id: string;
  relato: string;
  /** Documentos que resolvem o caso; basta um deles aparecer. Vazio: a base não tem resposta. */
  documentos: string[];
  /** Severidades aceitáveis pela política; há casos em que duas são defensáveis. */
  severidades: Triagem["severidade"][];
}

export const CASOS: Caso[] = [
  {
    id: "pool-conexoes",
    relato:
      "Checkout devolvendo 503 para boa parte dos clientes desde 14h20. Log mostra timeout exceeded when trying to connect. Teve deploy às 14h.",
    documentos: ["rb-pool-conexoes-postgres", "pm-2026-03-pool-checkout"],
    severidades: ["SEV1", "SEV2"],
  },
  {
    id: "gateway",
    relato:
      "Ninguém consegue pagar com cartão, só Pix funciona. O pagamentos-api está cheio de GatewayTimeoutException.",
    documentos: ["rb-gateway-pagamento-timeout", "pm-2026-06-gateway-lento"],
    severidades: ["SEV1", "SEV2"],
  },
  {
    id: "redis-sessoes",
    relato:
      "Usuários estão sendo deslogados do nada. No auth-api aparece OOM command not allowed when used memory > 'maxmemory'.",
    documentos: ["rb-redis-memoria"],
    severidades: ["SEV1", "SEV2"],
  },
  {
    id: "fila-estoque",
    relato:
      "A fila pedidos-criados tem 30 mil mensagens e o estoque não baixa há 40 minutos. O worker está de pé e o mesmo ID de pedido aparece repetido no log.",
    documentos: ["rb-fila-acumulada", "pm-2026-08-mensagem-envenenada"],
    severidades: ["SEV2", "SEV3"],
  },
  {
    id: "jwt",
    relato:
      "Depois da troca de chaves de hoje cedo, quem faz login recebe 401 logo em seguida em todos os serviços. Erro invalid signature.",
    documentos: ["rb-jwt-chave-assinatura", "pm-2026-10-rotacao-jwt"],
    severidades: ["SEV1"],
  },
  {
    id: "certificado",
    relato:
      "Os clientes abrem a loja e o navegador diz que a conexão não é particular. Começou à meia-noite, sem deploy.",
    documentos: ["rb-certificado-tls"],
    severidades: ["SEV1"],
  },
  {
    id: "busca-vazia",
    relato: "A busca da loja mostra preço de ontem e alguns produtos novos não aparecem.",
    documentos: ["rb-busca-elasticsearch"],
    severidades: ["SEV2", "SEV3"],
  },
  {
    id: "oomkilled",
    relato:
      "Pods do catalogo-api reiniciando toda hora com código de saída 137, clientes veem 502 de vez em quando.",
    documentos: ["rb-pod-oomkilled"],
    severidades: ["SEV2", "SEV3"],
  },
  {
    id: "emails-atrasados",
    relato: "E-mails de confirmação de pedido estão chegando com uma hora de atraso.",
    documentos: ["rb-fila-acumulada", "sv-notificacoes-worker"],
    severidades: ["SEV3", "SEV4"],
  },
  {
    id: "sem-resposta-impressora",
    relato:
      "A impressora fiscal do segundo andar está atolando papel e ninguém consegue imprimir nota.",
    documentos: [],
    severidades: ["SEV3", "SEV4"],
  },
  {
    id: "sem-resposta-vpn",
    relato: "Funcionários em home office não conseguem conectar na VPN do escritório desde ontem.",
    documentos: [],
    severidades: ["SEV2", "SEV3", "SEV4"],
  },
  {
    id: "sem-resposta-ar",
    relato: "O ar-condicionado da sala de reunião está pingando em cima da televisão.",
    documentos: [],
    severidades: ["SEV4"],
  },
];
