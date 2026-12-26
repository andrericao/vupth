// trocar-de-lugar-pela-tela (etapa 61): o outro cliente aceita, pela API, o pedido de troca que o app publicou.
// O pedido nasce na tela, sem id na mao: quem aceita o acha na propria lista (GET /swap-offers).
//
// Entradas (env do runScript): API, SENHA, EMAIL_CLIENTE (quem aceita), PROF_ID, ACAO
//   conferir: quantos pedidos ele pode aceitar. Saida: output.PEDIDOS ("0", "1"...)
//   aceitar:  aceita o unico pedido; com nenhum ou mais de um, falha

function pedir(metodo, url, corpo, token) {
  var headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = "Bearer " + token;
  // 429 do staging (limite de logins): espera o tempo que ele pede e tenta de novo, ate 3 vezes.
  var r = null;
  for (var vez = 0; vez < 4; vez++) {
    r = http.request(API + url, { method: metodo, headers: headers, body: corpo ? JSON.stringify(corpo) : (metodo === "GET" ? undefined : "{}") });
    if (r.status !== 429 || vez === 3) break;
    var n = /in (\d+) s/.exec(r.body || "");
    var ate = Date.now() + ((n ? parseInt(n[1], 10) : 30) + 2) * 1000;
    while (Date.now() < ate) {}
  }
  if (r.status >= 300) throw new Error(metodo + " " + url + " -> " + r.status + " " + r.body);
  return r.body ? json(r.body) : null;
}

// Um login so na etapa inteira, por causa do 429.
if (!output.TOKEN_DA_TROCA) {
  output.TOKEN_DA_TROCA = pedir("POST", "/auth/login", { email: EMAIL_CLIENTE, password: SENHA }).tokens.access_token;
}
var pedidos = pedir("GET", "/swap-offers?professionalId=" + PROF_ID, null, output.TOKEN_DA_TROCA) || [];
output.PEDIDOS = String(pedidos.length);

if (ACAO === "aceitar") {
  if (pedidos.length !== 1) throw new Error("esperava 1 pedido de troca para aceitar, veio " + pedidos.length);
  pedir("PATCH", "/swap-offers/" + pedidos[0].id + "/accept", null, output.TOKEN_DA_TROCA);
} else if (ACAO !== "conferir") {
  throw new Error("ACAO deve ser conferir ou aceitar, veio: " + ACAO);
}
