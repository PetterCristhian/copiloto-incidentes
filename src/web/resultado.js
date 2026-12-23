/*
 * Desenha uma análise. Todo texto entra como nó de texto, nunca como HTML: o conteúdo vem do
 * modelo e de relatos, então não é confiável.
 */
export function el(nome, atributos = {}, ...filhos) {
  const elemento = document.createElement(nome);
  for (const [chave, valor] of Object.entries(atributos)) elemento.setAttribute(chave, valor);
  elemento.append(...filhos.filter(Boolean));
  return elemento;
}

const NIVEL = { baixa: "Confiança baixa", media: "Confiança média", alta: "Confiança alta" };
const RISCO = { baixo: "Risco baixo", medio: "Risco médio", alto: "Risco alto" };
const CLASSE_DA_CONFIANCA = { alta: "baixo", media: "medio", baixa: "alto" };

const cartao = (titulo, ...filhos) =>
  el("section", { class: "cartao" }, el("h2", {}, titulo), ...filhos);

function botaoCopiar(texto) {
  const botao = el("button", { type: "button", class: "secundario pequeno" }, "Copiar");
  botao.addEventListener("click", async () => {
    try {
      await window.navigator.clipboard.writeText(texto);
      botao.textContent = "Copiado";
    } catch {
      botao.textContent = "Não foi possível copiar";
    }
  });
  return botao;
}

function linksDasFontes(fontes) {
  if (fontes.length === 0) return el("span", { class: "dica" }, "Sem fonte na base");
  const links = fontes.map((rotulo) => {
    const link = el("a", { href: `#${rotulo}` }, rotulo);
    link.addEventListener("click", () => {
      document.getElementById(rotulo).open = true;
    });
    return link;
  });
  return el("span", { class: "fontes" }, "Fontes:", ...links);
}

function resumo({ triagem, diagnostico }) {
  return el(
    "section",
    { class: "cartao" },
    el("h2", {}, triagem.titulo),
    el(
      "p",
      { class: "linha" },
      el("span", { class: `selo ${triagem.severidade}` }, triagem.severidade),
      el("span", { class: "dica" }, triagem.servicos.join(", ") || "Serviço não identificado"),
    ),
    el("p", {}, triagem.justificativa),
    diagnostico && el("p", {}, diagnostico.resumo),
  );
}

function semEvidencia() {
  return el(
    "section",
    { class: "cartao avisos" },
    el("h2", {}, "A base não tem resposta para este caso"),
    el(
      "p",
      {},
      "Nenhum runbook ou postmortem é parecido o bastante. Acione o time responsável e, ao resolver, registre o encerramento abaixo para a próxima vez.",
    ),
  );
}

function hipoteses({ hipoteses: lista, lacunas }) {
  return cartao(
    "Diagnóstico",
    ...lista.map((h) =>
      el(
        "div",
        { class: "item" },
        el("h3", {}, h.descricao),
        el("p", {}, `Como confirmar: ${h.comoConfirmar}`),
        el(
          "div",
          { class: "linha" },
          el("span", { class: `selo ${CLASSE_DA_CONFIANCA[h.confianca]}` }, NIVEL[h.confianca]),
          linksDasFontes(h.fontes),
        ),
      ),
    ),
    lacunas.length > 0 &&
      el(
        "div",
        { class: "item" },
        el("h3", {}, "O que falta saber"),
        el("ul", {}, ...lacunas.map((l) => el("li", {}, l))),
      ),
  );
}

function plano({ passos, criterioDeSucesso, quandoEscalar }) {
  return cartao(
    "Plano de ação",
    ...passos.map((p, i) =>
      el(
        "div",
        { class: "item" },
        el("h3", {}, `${i + 1}. ${p.acao}`),
        p.comando &&
          el("div", { class: "comando" }, el("pre", {}, p.comando), botaoCopiar(p.comando)),
        el(
          "div",
          { class: "linha" },
          el("span", { class: `selo ${p.risco}` }, RISCO[p.risco]),
          p.exigeAprovacao && el("span", { class: "selo alto" }, "Exige aprovação"),
          p.comando &&
            !p.comandoVerificado &&
            el("span", { class: "selo medio" }, "Comando fora da base"),
          linksDasFontes(p.fontes),
        ),
      ),
    ),
    el(
      "div",
      { class: "item" },
      el("p", {}, `Resolvido quando: ${criterioDeSucesso}`),
      el("p", {}, `Quando escalar: ${quandoEscalar}`),
    ),
  );
}

function comunicacao({ tecnica, negocio }) {
  const mensagem = (titulo, texto) =>
    el("div", {}, el("h3", {}, titulo), el("p", { class: "texto" }, texto), botaoCopiar(texto));
  return cartao(
    "Comunicação",
    el(
      "div",
      { class: "duas" },
      mensagem("Canal técnico", tecnica),
      mensagem("Áreas de negócio", negocio),
    ),
  );
}

function evidencias(lista) {
  return cartao(
    "Evidências consultadas",
    ...lista.map((e) =>
      el(
        "details",
        { id: e.rotulo },
        el("summary", {}, `${e.rotulo} · ${e.titulo} — ${e.secao}`),
        el(
          "p",
          { class: "dica" },
          `${e.tipo}${e.origem === "aplicacao" ? " registrado por usuário" : ""} · similaridade do documento ${e.similaridade.toFixed(2).replace(".", ",")}`,
        ),
        el("p", { class: "texto" }, e.texto.slice(e.texto.indexOf("\n") + 1)),
      ),
    ),
  );
}

function barra(inicio, largura) {
  const SVG = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", "trilha");
  svg.setAttribute("aria-hidden", "true");
  const retangulo = document.createElementNS(SVG, "rect");
  const atributos = { x: `${inicio}%`, width: `${Math.max(largura, 0.5)}%`, height: "100%", rx: 3 };
  for (const [chave, valor] of Object.entries(atributos)) retangulo.setAttribute(chave, valor);
  svg.append(retangulo);
  return svg;
}

function rastro(spans) {
  const total = Math.max(...spans.map((s) => s.inicioMs + s.duracaoMs), 1);
  const tokens = spans.reduce((soma, s) => soma + s.tokensEntrada + s.tokensSaida, 0);
  const segundos = (ms) => `${(ms / 1000).toFixed(1).replace(".", ",")} s`;
  return el(
    "section",
    { class: "cartao" },
    el(
      "details",
      {},
      el(
        "summary",
        {},
        `Rastro da execução: ${segundos(total)}, ${tokens.toLocaleString("pt-BR")} tokens`,
      ),
      el(
        "div",
        { class: "rastro" },
        ...spans.flatMap((s) => [
          el("span", { class: s.nome.includes(":") ? "filho" : "" }, s.nome),
          barra((s.inicioMs / total) * 100, (s.duracaoMs / total) * 100),
          el(
            "span",
            {},
            `${segundos(s.duracaoMs)}${s.tokensSaida ? ` · ${s.tokensEntrada}+${s.tokensSaida}` : ""}${s.erro ? " · erro" : ""}`,
          ),
        ]),
      ),
    ),
  );
}

const CAMPOS = {
  causaRaiz: "Causa raiz",
  solucao: "Solução aplicada",
  prevencao: "Como evitar que se repita",
};

function encerramento(analise, aoEncerrar) {
  if (analise.encerramento) {
    return cartao(
      "Encerrada",
      ...Object.entries(CAMPOS).map(([campo, titulo]) =>
        el(
          "div",
          { class: "item" },
          el("h3", {}, titulo),
          el("p", { class: "texto" }, analise.encerramento[campo]),
        ),
      ),
      el("p", { class: "dica" }, "Este registro já faz parte da base de conhecimento."),
    );
  }
  const falha = el("p", { class: "erro", role: "alert", hidden: "" });
  const botao = el("button", { type: "submit" }, "Encerrar e ensinar a base");
  const formulario = el(
    "form",
    {},
    ...Object.entries(CAMPOS).flatMap(([campo, titulo]) => [
      el("label", { for: campo }, titulo),
      el("textarea", {
        id: campo,
        name: campo,
        rows: "2",
        required: "",
        minlength: "5",
        maxlength: "3000",
      }),
    ]),
    falha,
    botao,
  );
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    botao.disabled = true;
    falha.hidden = true;
    const dados = Object.fromEntries(
      Object.keys(CAMPOS).map((c) => [c, formulario.elements[c].value]),
    );
    try {
      await aoEncerrar(analise.id, dados);
    } catch (erro) {
      falha.textContent = erro.message;
      falha.hidden = false;
      botao.disabled = false;
    }
  });
  return cartao(
    "Encerrar incidente",
    el(
      "p",
      { class: "dica" },
      "O que você registrar vira um postmortem pesquisável nas próximas análises.",
    ),
    formulario,
  );
}

export function desenharAnalise(analise, aoEncerrar) {
  const blocos = [
    resumo(analise),
    analise.situacao === "sem_evidencia" && semEvidencia(),
    analise.avisos.length > 0 &&
      el(
        "section",
        { class: "cartao avisos" },
        el("h2", {}, "Atenção"),
        el("ul", {}, ...analise.avisos.map((a) => el("li", {}, a))),
      ),
    analise.diagnostico && hipoteses(analise.diagnostico),
    analise.plano && plano(analise.plano),
    comunicacao(analise.comunicacao),
    analise.evidencias.length > 0 && evidencias(analise.evidencias),
    rastro(analise.rastro),
    encerramento(analise, aoEncerrar),
  ];
  return el("div", {}, ...blocos.filter(Boolean));
}
