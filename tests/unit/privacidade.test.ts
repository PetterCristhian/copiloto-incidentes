import { describe, expect, it } from "vitest";
import { mascararSegredos } from "../../src/domain/privacidade.ts";

describe("RNF-01: mascaramento de segredos", () => {
  it.each([
    ["Authorization: Bearer abcdef123456789", "abcdef123456789"],
    ["Basic dXNlcjpzZW5oYTEyMw==", "dXNlcjpzZW5oYTEyMw"],
    ["token eyJhbGciOi.eyJzdWIiOi.SflKxwRJ", "SflKxwRJ"],
    ["postgres://app:segredo123@db/pedidos", "segredo123"],
    ["DB_PASSWORD=hunter2 no deploy", "hunter2"],
    ['{"api_key": "abc-987"}', "abc-987"],
    ["senha: minhaSenha!", "minhaSenha"],
    ["chave sk-proj-abcdefghijklmnop", "abcdefghijklmnop"],
    ["AKIAIOSFODNN7EXAMPLE", "AKIAIOSFODNN7EXAMPLE"],
    ["cliente ana@empresa.com.br reclamou", "ana@empresa"],
    ["CPF 123.456.789-09", "123.456.789-09"],
    ["cartão 4111 1111 1111 1111", "4111 1111"],
    ["-----BEGIN RSA PRIVATE KEY-----\nMIIabc\n-----END RSA PRIVATE KEY-----", "MIIabc"],
  ])("remove o dado sensível de %j", (texto, segredo) => {
    expect(mascararSegredos(texto)).not.toContain(segredo);
  });

  it("preserva o que ajuda no diagnóstico", () => {
    const texto =
      "checkout-api 503 às 14h20, pedido 48213, kid=2026-10, https://api.exemplo/status";
    expect(mascararSegredos(texto)).toBe(texto);
  });

  it("não altera um texto já mascarado", () => {
    const uma = mascararSegredos("senha=abc postgres://a:b@c Bearer abcdefghijk");
    expect(mascararSegredos(uma)).toBe(uma);
  });
});
