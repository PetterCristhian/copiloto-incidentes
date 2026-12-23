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
    ["AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI", "wJalr"],
    ["SECRET_KEY=abc123xyz", "abc123"],
    ["DATABASE_PASS=hunter2", "hunter2"],
    ["redis://:S3nh4Forte@cache:6379", "S3nh4"],
    ["postgres://app:p@ssw0rd@db/x", "ssw0rd"],
    ["mysql --password hunter2 -h db", "hunter2"],
    ["a senha é hunter2", "hunter2"],
    ['{\\"password\\":\\"hunter2\\"}', "hunter2"],
    ['{"password": "minha senha secreta"}', "secreta"],
    ["senha=ab;cdef", "cdef"],
    ["github_pat_11ABCDEFG0123456789", "11ABCDEFG"],
    ["ghs_abcdefghij0123456789", "abcdefghij"],
    ["glpat-abcdefghij0123456789", "abcdefghij"],
    ["AIzaSyA1234567890abcdefghij", "SyA123"],
    ["Authorization: Token abc123def", "abc123def"],
    ["access_token=9f8e7d6c5b", "9f8e7d"],
    ["CPF 52998224725", "52998224725"],
    ["cartão 4111111111111111", "41111111"],
    ["-----BEGIN PRIVATE KEY-----\nMIIabc sem fim", "MIIabc"],
  ])("remove o dado sensível de %j", (texto, segredo) => {
    expect(mascararSegredos(texto)).not.toContain(segredo);
  });

  it.each([
    "checkout-api 503 às 14h20, pedido 48213, kid=2026-10, https://api.exemplo/status",
    "invalid token: signature verification failed",
    "token: expired",
    "Basic functionality fora do ar",
    "pedido 12345678901 e protocolo 1234567890123456",
    "GET http://checkout-api:8080/pedidos/503?pagina=2",
    "a secretaria: Maria avisou que a senha é recusada",
  ])("preserva o que ajuda no diagnóstico: %s", (texto) => {
    expect(mascararSegredos(texto)).toBe(texto);
  });

  it("mascara o e-mail na URL sem perder porta e rota", () => {
    expect(mascararSegredos("http://checkout-api:8080/pedidos/503?cliente=ana@x.com")).toBe(
      "http://checkout-api:8080/pedidos/503?cliente=[EMAIL]",
    );
  });

  it("continua rápido com o maior relato aceito", () => {
    const inicio = performance.now();
    for (const trecho of ["a", "a-", "1 ", "token", "x://a:", "senha=", "-----BEGIN PRIVATE KEY"]) {
      mascararSegredos(trecho.repeat(8000 / trecho.length));
    }
    expect(performance.now() - inicio).toBeLessThan(1000);
  });

  it("não altera um texto já mascarado", () => {
    const uma = mascararSegredos("senha=abc postgres://a:b@c Bearer abcdefghijk");
    expect(mascararSegredos(uma)).toBe(uma);
  });
});
