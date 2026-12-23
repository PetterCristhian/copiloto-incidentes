import { montarAplicacao } from "./composicao.ts";
import { lerAmbiente } from "./config/ambiente.ts";

try {
  const env = lerAmbiente();
  const { servidor } = await montarAplicacao(env);
  await servidor.listen({ host: env.HOST, port: env.PORT });
  for (const sinal of ["SIGINT", "SIGTERM"] as const) {
    process.once(sinal, () => void servidor.close().then(() => process.exit(0)));
  }
} catch (erro) {
  process.stderr.write(
    `Não foi possível iniciar: ${erro instanceof Error ? erro.message : String(erro)}\n`,
  );
  process.exit(1);
}
