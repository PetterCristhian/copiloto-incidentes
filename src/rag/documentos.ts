import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { TIPOS_DE_DOCUMENTO } from "../domain/esquemas.ts";

const esquemaCabecalho = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, "use letras minúsculas, números e hífen"),
  tipo: z.enum(TIPOS_DE_DOCUMENTO),
  titulo: z.string().min(3),
  servicos: z.array(z.string()),
});

export type Origem = "arquivo" | "aplicacao";
export type Documento = z.infer<typeof esquemaCabecalho> & { corpo: string };

export interface Trecho {
  documentoId: string;
  tipo: Documento["tipo"];
  titulo: string;
  secao: string;
  servicos: string[];
  origem: Origem;
  ordem: number;
  texto: string;
}

export function lerDocumento(conteudo: string, nome: string): Documento {
  const partes = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(conteudo.replace(/\r\n/g, "\n"));
  if (!partes) throw new Error(`${nome}: cabeçalho ausente (bloco entre ---)`);
  const [, cabecalho = "", corpo = ""] = partes;
  const campos = Object.fromEntries(
    cabecalho.split("\n").map((linha) => {
      const separador = linha.indexOf(":");
      const valor = linha.slice(separador + 1).trim();
      const lista = /^\[(.*)\]$/.exec(valor);
      return [
        linha.slice(0, separador).trim(),
        lista
          ? (lista[1] ?? "")
              .split(",")
              .map((i) => i.trim())
              .filter(Boolean)
          : valor,
      ];
    }),
  );
  const resultado = esquemaCabecalho.safeParse(campos);
  if (!resultado.success) {
    const erros = resultado.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    throw new Error(`${nome}: cabeçalho inválido (${erros.join("; ")})`);
  }
  return { ...resultado.data, corpo: corpo.trim() };
}

/** Um trecho por seção `##`. O título vai junto para o trecho fazer sentido fora do documento. */
export function dividirDocumento(documento: Documento, origem: Origem): Trecho[] {
  const { id, tipo, titulo, servicos, corpo } = documento;
  return corpo
    .split(/^## /m)
    .map((bloco) => bloco.trim())
    .filter(Boolean)
    .map((bloco, ordem) => {
      const fimDoTitulo = bloco.indexOf("\n");
      const secao = fimDoTitulo === -1 ? bloco : bloco.slice(0, fimDoTitulo).trim();
      const texto = fimDoTitulo === -1 ? "" : bloco.slice(fimDoTitulo + 1).trim();
      return {
        documentoId: id,
        tipo,
        titulo,
        secao,
        servicos,
        origem,
        ordem,
        texto: `${titulo} — ${secao}\n${texto}`,
      };
    });
}

export async function lerPasta(pasta: string): Promise<Documento[]> {
  const entradas = await readdir(pasta, { recursive: true });
  const arquivos = entradas.filter((nome) => nome.endsWith(".md")).sort();
  const documentos = await Promise.all(
    arquivos.map(async (nome) => lerDocumento(await readFile(join(pasta, nome), "utf8"), nome)),
  );
  const ids = documentos.map((d) => d.id);
  const repetido = ids.find((id, i) => ids.indexOf(id) !== i);
  if (repetido) throw new Error(`ID de documento repetido: ${repetido}`);
  return documentos;
}

export function listarServicos(documentos: Documento[]): string[] {
  return documentos.filter((d) => d.tipo === "servico").flatMap((d) => d.servicos);
}
