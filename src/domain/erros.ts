/** Erro previsto, com mensagem segura para mostrar ao usuário e o status HTTP correspondente. */
export class ErroDeAplicacao extends Error {
  readonly status: number;
  constructor(status: number, mensagem: string, opcoes?: ErrorOptions) {
    super(mensagem, opcoes);
    this.name = "ErroDeAplicacao";
    this.status = status;
  }
}
