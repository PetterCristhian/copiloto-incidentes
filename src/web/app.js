import { desenharAnalise, el } from "./resultado.js";

const ETAPAS = {
  triar: "Triagem",
  buscar_evidencias: "Busca de evidências",
  diagnosticar: "Diagnóstico",
  planejar: "Plano de ação",
  validar_plano: "Validação",
  comunicar: "Comunicação",
};
const EXEMPLOS = {
  "Checkout com 503":
    "Checkout devolvendo 503 para boa parte dos clientes desde 14h20. O log mostra timeout exceeded when trying to connect. Teve deploy às 14h.",
  "Fila parada":
    "A fila pedidos-criados tem 30 mil mensagens e o estoque não baixa há 40 minutos. O worker está de pé e o mesmo ID de pedido aparece repetido no log.",
  "Fora da base":
    "Funcionários em home office não conseguem conectar na VPN do escritório desde ontem.",
};

const pegar = (id) => document.getElementById(id);
const [formulario, relato, enviar, etapas, erro, resultado, historico] = [
  "formulario",
  "relato",
  "enviar",
  "etapas",
  "erro",
  "resultado",
  "historico",
].map(pegar);

function mostrarErro(mensagem) {
  erro.textContent = mensagem;
  erro.hidden = !mensagem;
}

async function pedirJson(url, opcoes) {
  const resposta = await fetch(url, opcoes);
  const corpo = await resposta.json();
  if (!resposta.ok) throw new Error(corpo.erro ?? "Falha na requisição.");
  return corpo;
}

/** Lê Server-Sent Events de um POST; o EventSource do navegador só aceita GET. */
async function* lerEventos(resposta) {
  const leitor = resposta.body.getReader();
  const decodificador = new TextDecoder();
  let pendente = "";
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) return;
    pendente += decodificador.decode(value, { stream: true });
    const blocos = pendente.split("\n\n");
    pendente = blocos.pop();
    for (const bloco of blocos) {
      const [, tipo, dados] = /^event: (.*)\ndata: (.*)$/s.exec(bloco) ?? [];
      if (tipo) yield { tipo, dados: JSON.parse(dados) };
    }
  }
}

function prepararEtapas() {
  etapas.replaceChildren(
    ...Object.entries(ETAPAS).map(([nome, titulo]) => el("li", { "data-etapa": nome }, titulo)),
  );
  etapas.hidden = false;
}

function marcarEtapa({ etapa, situacao }) {
  const item = etapas.querySelector(`[data-etapa="${etapa}"]`);
  if (item) item.dataset.situacao = situacao;
}

function mostrar(analise) {
  resultado.replaceChildren(desenharAnalise(analise, encerrar));
}

async function encerrar(id, dados) {
  await pedirJson(`/api/analises/${id}/encerramento`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dados),
  });
  await abrir(id);
}

async function abrir(id) {
  mostrarErro("");
  etapas.hidden = true;
  try {
    const analise = await pedirJson(`/api/analises/${encodeURIComponent(id)}`);
    relato.value = analise.relato;
    mostrar(analise);
    await carregarHistorico(id);
  } catch (falha) {
    mostrarErro(falha.message);
  }
}

async function carregarHistorico(atual) {
  const analises = await pedirJson("/api/analises");
  const itens = analises.map((a) => {
    const data = new Date(a.criadaEm).toLocaleString("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
    });
    const botao = el(
      "button",
      { type: "button", "aria-current": String(a.id === atual) },
      el("span", { class: a.severidade }, `${a.severidade} `),
      a.titulo,
      el("small", {}, `${data}${a.encerrada ? " · encerrada" : ""}`),
    );
    botao.addEventListener("click", () => void abrir(a.id));
    return el("li", {}, botao);
  });
  historico.replaceChildren(
    ...(itens.length ? itens : [el("li", { class: "dica" }, "As análises feitas aparecem aqui.")]),
  );
}

async function analisar(texto) {
  const resposta = await fetch("/api/analises/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ relato: texto }),
  });
  if (!resposta.ok) throw new Error((await resposta.json()).erro);
  for await (const { tipo, dados } of lerEventos(resposta)) {
    if (tipo === "etapa") marcarEtapa(dados);
    if (tipo === "erro") throw new Error(dados.erro);
    if (tipo === "concluida") return dados;
  }
  throw new Error("A conexão caiu antes do fim da análise.");
}

formulario.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  mostrarErro("");
  resultado.replaceChildren();
  prepararEtapas();
  enviar.disabled = true;
  enviar.textContent = "Analisando…";
  try {
    const analise = await analisar(relato.value);
    mostrar(analise);
    await carregarHistorico(analise.id);
  } catch (falha) {
    mostrarErro(falha.message);
  } finally {
    etapas.hidden = true;
    enviar.disabled = false;
    enviar.textContent = "Analisar incidente";
  }
});

pegar("nova").addEventListener("click", () => {
  relato.value = "";
  mostrarErro("");
  resultado.replaceChildren();
  relato.focus();
  void carregarHistorico();
});

for (const [titulo, texto] of Object.entries(EXEMPLOS)) {
  const botao = el("button", { type: "button", class: "secundario pequeno" }, titulo);
  botao.addEventListener("click", () => {
    relato.value = texto;
    relato.focus();
  });
  pegar("exemplos").append(botao);
}
carregarHistorico().catch((falha) => mostrarErro(falha.message));
