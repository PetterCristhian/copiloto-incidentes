/*
 * Avalia o copiloto com o modelo e o Weaviate reais e grava docs/AVALIACAO.md.
 *   npm run eval                 triagem e busca
 *   npm run eval -- --completo   análise inteira, com métricas do plano
 */
import { writeFile } from "node:fs/promises";
import { montarAplicacao } from "../src/composicao.ts";
import { lerAmbiente } from "../src/config/ambiente.ts";
import type { Analise } from "../src/domain/esquemas.ts";
import { recuperarEvidencias } from "../src/rag/recuperacao.ts";
import { CASOS, type Caso } from "./casos.ts";

const SIMULTANEOS = 2;
const completo = process.argv.includes("--completo");
const env = lerAmbiente({ ...process.env, LOG_LEVEL: "silent", BANCO: ":memory:" });
const { servidor, experts, base, analisar } = await montarAplicacao(env);

type Parcial = Pick<Analise, "triagem" | "evidencias"> & Partial<Analise>;
interface Resultado {
  caso: Caso;
  segundos: number;
  documentos: string[];
  buscaCerta: boolean;
  severidadeCerta: boolean;
  analise: Parcial | null;
  erro: string;
}

async function executar(caso: Caso): Promise<Parcial> {
  if (completo) return analisar(caso.relato);
  const triagem = await experts.triagem(caso.relato);
  return {
    triagem,
    evidencias: await recuperarEvidencias(base, [caso.relato, ...triagem.consultas]),
  };
}

async function avaliar(caso: Caso): Promise<Resultado> {
  const inicio = performance.now();
  const analise = await executar(caso).catch((erro: unknown) => String(erro));
  const segundos = (performance.now() - inicio) / 1000;
  if (typeof analise === "string") {
    return {
      caso,
      segundos,
      documentos: [],
      buscaCerta: false,
      severidadeCerta: false,
      analise: null,
      erro: analise,
    };
  }
  const documentos = [...new Set(analise.evidencias.map((e) => e.documentoId))];
  return {
    caso,
    segundos,
    documentos,
    buscaCerta:
      caso.documentos.length === 0
        ? documentos.length === 0
        : caso.documentos.some((d) => documentos.includes(d)),
    severidadeCerta: caso.severidades.includes(analise.triagem.severidade),
    analise,
    erro: "",
  };
}

const resultados: Resultado[] = [];
const pendentes = [...CASOS];
await Promise.all(
  Array.from({ length: SIMULTANEOS }, async () => {
    for (let caso = pendentes.shift(); caso; caso = pendentes.shift()) {
      const resultado = await avaliar(caso);
      resultados.push(resultado);
      const marca = (certo: boolean) => (certo ? "ok" : "FALHOU");
      process.stdout.write(
        `${caso.id}: busca ${marca(resultado.buscaCerta)}, severidade ${marca(resultado.severidadeCerta)}, ${resultado.segundos.toFixed(1)} s ${resultado.erro}\n`,
      );
    }
  }),
);
await servidor.close();

const ordem = new Map(CASOS.map((c, i) => [c.id, i]));
resultados.sort((a, b) => ordem.get(a.caso.id)! - ordem.get(b.caso.id)!);
const comResposta = resultados.filter((r) => r.caso.documentos.length > 0);
const semResposta = resultados.filter((r) => r.caso.documentos.length === 0);
const fracao = <T>(itens: T[], condicao: (item: T) => boolean) =>
  `${itens.filter(condicao).length}/${itens.length}`;

const linhas = [
  ["Documento certo entre as evidências", fracao(comResposta, (r) => r.buscaCerta)],
  ["Absteve-se quando a base não tem resposta", fracao(semResposta, (r) => r.buscaCerta)],
  ["Severidade aceitável", fracao(resultados, (r) => r.severidadeCerta)],
];
if (completo) {
  const passos = resultados.flatMap((r) => r.analise?.plano?.passos ?? []);
  const hipoteses = resultados.flatMap((r) => r.analise?.diagnostico?.hipoteses ?? []);
  const comandos = passos.filter((p) => p.comando);
  linhas.push(
    ["Hipóteses com fonte válida", fracao(hipoteses, (h) => h.fontes.length > 0)],
    ["Passos do plano com fonte válida", fracao(passos, (p) => p.fontes.length > 0)],
    ["Comandos que constam na base", fracao(comandos, (p) => p.comandoVerificado)],
  );
}

const modelo = env.PROVEDOR === "openai" ? env.OPENAI_MODELO : env.OLLAMA_MODELO;
const embeddings =
  env.PROVEDOR === "openai" ? env.OPENAI_MODELO_EMBEDDINGS : env.OLLAMA_MODELO_EMBEDDINGS;
await writeFile(
  "docs/AVALIACAO.md",
  `# Avaliação

Gerado por \`npm run eval${completo ? " -- --completo" : ""}\` em ${new Date().toISOString().slice(0, 10)}, com ${modelo} e ${embeddings}.

| Métrica | Resultado |
| --- | --- |
${linhas.map((l) => `| ${l.join(" | ")} |`).join("\n")}

| Caso | Documentos recuperados | Busca | Severidade | Tempo |
| --- | --- | --- | --- | --- |
${resultados
  .map((r) => {
    const certo = (valor: boolean) => (valor ? "certa" : "**errada**");
    const severidade = r.analise?.triagem.severidade ?? "sem resposta";
    return `| ${r.caso.id} | ${r.documentos.join(", ") || "nenhum"} | ${certo(r.buscaCerta)} | ${severidade} (${certo(r.severidadeCerta)}) | ${r.segundos.toFixed(1)} s |`;
  })
  .join("\n")}

## Limites desta avaliação

- São ${CASOS.length} casos escritos junto com a base, então os números mostram que o fluxo funciona, não o desempenho em produção.
- A similaridade mínima foi escolhida com estes mesmos casos; não há um conjunto separado de teste.
- Fonte válida quer dizer que a citação existe, não que ela sustenta a afirmação. Isso exige leitura humana.
- O tempo inclui a espera na fila, porque ${SIMULTANEOS} casos rodam ao mesmo tempo.
`,
);
