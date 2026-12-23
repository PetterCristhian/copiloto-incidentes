/*
 * Classificação de comandos. Duas perguntas independentes:
 *  - é destrutivo? lista do que apaga ou não tem volta; exige aprovação.
 *  - é só leitura? lista do que comprovadamente não altera nada.
 * O que não está em nenhuma das duas é tratado como alteração de produção. Assim, um comando que
 * a lista de destrutivos esqueceu ainda assim não passa como risco baixo.
 */

const OPCOES = String.raw`(?:\s+--?[\w-]+(?:=\S+|\s+(?!-)\S+)?)*`;
const NO_INICIO = String.raw`(?:^|[;&|(\n]\s*|\bsudo\s+|\bxargs\s+(?:-\S+\s+)*)`;

const DESTRUTIVOS: RegExp[] = [
  new RegExp(`${NO_INICIO}(?:rm|unlink|shred|mkfs\\S*|shutdown|reboot|halt|dropdb|dropuser)\\s`),
  /\brm\s[^\n;|&]*?-{1,2}(?:\w*[rRf]|recursive|force)\b/,
  /\bfind\s[^\n;|&]*-(?:delete|exec\s+rm)\b/,
  /\bdd\s[^\n;|&]*of=/,
  /\btruncate\s+(?:-s|--size)/i,
  /\b(?:drop|truncate)\s+(?:table|database|schema|index|view|role|user)\b/i,
  /(?:^|;)\s*truncate\s+\w/i,
  /\bdelete\s+from\b/i,
  /\bflush(?:all|db)\b/i,
  /\bredis-cli\s[^\n;|&]*\b(?:del|unlink)\s/i,
  new RegExp(`\\bkubectl${OPCOES}\\s+(?:delete|drain)\\b`, "i"),
  new RegExp(`\\bkubectl${OPCOES}\\s+replace\\s[^\\n;|&]*--force\\b`, "i"),
  /\b(?:purge|delete)_(?:queue|vhost|user)\b/i,
  /\brabbitmqadmin\s[^\n;|&]*\b(?:purge|delete)\s/i,
  /\brabbitmqctl\s[^\n;|&]*\b(?:force_)?reset\b/i,
  /\bterraform\s[^\n;|&]*\bdestroy\b/i,
  /\bcurl\b[^\n;|&]*\s(?:-\w*X\s*|--request[\s=]+)DELETE\b/i,
  /\bgit\s+push\b[^\n;|&]*(?:--force|\s-f\b|\s\+\S)/i,
  /\bgit\s+(?:reset\s[^\n;|&]*--hard|clean\s+-)/i,
  /\bdocker\s[^\n;|&]*\b(?:prune|rm|rmi)\b/i,
  /\bdocker[\s-]compose\s[^\n;|&]*\bdown\s[^\n;|&]*(?:-v|--volumes)\b/i,
  /\bhelm\s+(?:uninstall|delete)\b/i,
  /\baws\s+s3\s+(?:rm|rb)\b/i,
];

const SOMENTE_LEITURA: RegExp[] = [
  new RegExp(
    `^kubectl${OPCOES}\\s+(?:get|describe|logs|top|events|explain|version|cluster-info|rollout\\s+(?:status|history))\\b`,
    "i",
  ),
  /^redis-cli\s+(?:-[hpna]\s+\S+\s+)*(?:info|ping|dbsize|ttl|get|scan|slowlog\s+get|config\s+get|memory\s+usage|--bigkeys)\b/i,
  /^rabbitmqctl\s+(?:-\S+\s+)*(?:list_\w+|status|cluster_status)\b/i,
  /^curl(?!.*\s(?:-\w*[XdTFoO]|--(?:request|data|upload|form|output|json)))\s/,
  /^openssl\s+(?:s_client|x509\s(?!.*-(?:signkey|CA|out)))/,
  /^docker\s+(?:ps|logs|inspect|stats|images)\b/i,
  /^systemctl\s+(?:status|is-active|list-units)\b/i,
  /^git\s+(?:status|log|diff|show)\b/i,
  /^(?:echo|cat|grep|head|tail|ls|df|du|ps|free|uptime|dig|nslookup|ping|netstat|ss|jq|wc|journalctl)\b/,
];
const CONSULTA_SQL = /^(?:select|show|explain)\b/i;
const EFEITO_EM_SQL =
  /\b(?:pg_(?!stat|settings|locks|class|size|total)\w+|set_config|nextval|lo_\w+|dblink\w*|into|for\s+update|insert|update|delete|drop|alter|analyze)\b/i;

/** Desfaz continuação de linha e aspas, que não mudam o comando mas escondem a palavra. */
const normalizar = (comando: string) =>
  comando
    .replace(/\\\r?\n/g, " ")
    .replace(/["']/g, "")
    .trim();

export function ehDestrutivo(texto: string): boolean {
  const alvo = normalizar(texto);
  return DESTRUTIVOS.some((padrao) => padrao.test(alvo));
}

export function ehSomenteLeitura(comando: string): boolean {
  const alvo = normalizar(comando);
  if (CONSULTA_SQL.test(alvo)) {
    return !EFEITO_EM_SQL.test(alvo) && !/;\s*\S/.test(alvo);
  }
  // Substituição de comando e gravação em arquivo podem esconder qualquer coisa.
  if (/\$\(|`|<\(|>(?!\s*(?:\/dev\/null|&\d))/.test(alvo)) return false;
  return alvo
    .split(/&&|\|\||[;|\n]|&(?!\d)/)
    .map((parte) => parte.trim())
    .filter(Boolean)
    .every((parte) => SOMENTE_LEITURA.some((padrao) => padrao.test(parte)));
}

const ROLLBACK = new RegExp(`^kubectl${OPCOES}\\s+rollout\\s+undo\\s+[\\w./-]+${OPCOES}$`, "i");

/** Só o rollback puro: com encadeamento ou substituição, deixa de ser reconhecido. */
export function ehRollback(comando: string): boolean {
  const alvo = normalizar(comando);
  return !/[;&|`$<>\n]/.test(alvo) && ROLLBACK.test(alvo);
}

const FERRAMENTAS =
  /\b(?:kubectl|redis-cli|rabbitmqctl|rabbitmqadmin|curl|docker|helm|terraform|systemctl|cmctl|psql|aws)\s+[^`.]+/gi;

/** Comandos escritos no meio de uma frase, em vez de no campo próprio. */
export function comandosNoTexto(texto: string): string[] {
  return texto.match(FERRAMENTAS) ?? [];
}
