import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Analise, Encerramento } from "../domain/esquemas.ts";

export interface ResumoDaAnalise {
  id: string;
  criadaEm: string;
  titulo: string;
  severidade: string;
  encerrada: boolean;
}

/** RF-10: histórico em SQLite. A análise é um documento; as colunas atendem só à listagem. */
export class RepositorioDeAnalises {
  readonly #banco: DatabaseSync;

  constructor(caminho: string) {
    if (caminho !== ":memory:") mkdirSync(dirname(caminho), { recursive: true });
    this.#banco = new DatabaseSync(caminho);
    this.#banco.exec(`
      CREATE TABLE IF NOT EXISTS analises (
        id TEXT PRIMARY KEY,
        criada_em TEXT NOT NULL,
        titulo TEXT NOT NULL,
        severidade TEXT NOT NULL,
        encerrada INTEGER NOT NULL DEFAULT 0,
        dados TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS analises_por_data ON analises (criada_em DESC);
    `);
  }

  salvar(analise: Analise): void {
    this.#banco
      .prepare(
        "INSERT INTO analises (id, criada_em, titulo, severidade, dados) VALUES (?, ?, ?, ?, ?)",
      )
      .run(
        analise.id,
        analise.criadaEm,
        analise.triagem.titulo,
        analise.triagem.severidade,
        JSON.stringify(analise),
      );
  }

  buscar(id: string): Analise | null {
    const linha = this.#banco.prepare("SELECT dados FROM analises WHERE id = ?").get(id);
    return linha ? (JSON.parse(String(linha["dados"])) as Analise) : null;
  }

  listar(limite = 30): ResumoDaAnalise[] {
    return this.#banco
      .prepare(
        "SELECT id, criada_em, titulo, severidade, encerrada FROM analises ORDER BY criada_em DESC LIMIT ?",
      )
      .all(limite)
      .map((linha) => ({
        id: String(linha["id"]),
        criadaEm: String(linha["criada_em"]),
        titulo: String(linha["titulo"]),
        severidade: String(linha["severidade"]),
        encerrada: linha["encerrada"] === 1,
      }));
  }

  /** Devolve falso se a análise já estava encerrada, o que torna a operação segura em corrida. */
  encerrar(id: string, encerramento: Encerramento): boolean {
    const { changes } = this.#banco
      .prepare(
        "UPDATE analises SET encerrada = 1, dados = json_set(dados, '$.encerramento', json(?)) WHERE id = ? AND encerrada = 0",
      )
      .run(JSON.stringify(encerramento), id);
    return changes === 1;
  }

  fechar(): void {
    this.#banco.close();
  }
}
