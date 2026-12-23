import { describe, expect, it } from "vitest";
import { lerAmbiente } from "../../src/config/ambiente.ts";
import { criarProvedor } from "../../src/llm/provedores.ts";

describe("RNF-03: configuração e troca de provedor", () => {
  it("usa Ollama por padrão e trata variável vazia como ausente", () => {
    const env = lerAmbiente({ OPENAI_API_KEY: "", PORT: "", BUSCA_SIMILARIDADE_MINIMA: "" });
    expect(env).toMatchObject({ PROVEDOR: "ollama", PORT: 3000 });
    expect(env.BUSCA_SIMILARIDADE_MINIMA).toBeUndefined();
  });

  it("recusa OpenAI sem chave e explica qual variável falta", () => {
    expect(() => lerAmbiente({ PROVEDOR: "openai" })).toThrow(/OPENAI_API_KEY: é obrigatória/);
  });

  it("recusa valores fora do domínio", () => {
    expect(() => lerAmbiente({ PORT: "abc" })).toThrow(/PORT/);
    expect(() => lerAmbiente({ BUSCA_SIMILARIDADE_MINIMA: "2" })).toThrow(/SIMILARIDADE/);
  });

  it("monta o provedor escolhido sem mudar o restante do código", () => {
    const local = criarProvedor(lerAmbiente({}));
    const nuvem = criarProvedor(lerAmbiente({ PROVEDOR: "openai", OPENAI_API_KEY: "teste" }));
    expect(local.chat._llmType()).toBe("ollama");
    expect(nuvem.chat._llmType()).toBe("openai");
    expect(local.modeloEmbeddings).not.toBe(nuvem.modeloEmbeddings);
  });

  it("deixa a similaridade mínima ser ajustada por variável", () => {
    const env = lerAmbiente({ BUSCA_SIMILARIDADE_MINIMA: "0.2" });
    expect(criarProvedor(env).similaridadeMinima).toBe(0.2);
  });
});
