// aviso-de-horario-ocupado (DEC-515): o profissional marca OUTRA pessoa em cima do horario do pedido PENDING mais
// novo. O Backend encerra o pedido sozinho e avisa o cliente (CUT_EXPIRED com reason SLOT_TAKEN).
//
// Entradas (env do runScript): API, SENHA, EMAIL_PROF

// PATCH/PUT sem corpo: o http do Maestro (OkHttp) recusa ("method PATCH must
// have a request body", bateria 09/10 20:30, 10.07) — vai um "{}".
function pedir(metodo, url, corpo, token) {
  var headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = "Bearer " + token;
  // 429 do staging (limite de logins, baterias seguidas — Partner, 11/10): espera
  // o tempo que ele pede ("try again in N s") e tenta de novo, ate 3 vezes.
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

var token = pedir("POST", "/auth/login", { email: EMAIL_PROF, password: SENHA }).tokens.access_token;
var pendentes = (pedir("GET", "/attendances/cut-requests", null, token) || []).filter(function (p) { return !!p.desired_time; });
if (pendentes.length === 0) throw new Error("nenhum pedido com horario esperando o profissional");
pendentes.sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
var pedido = pendentes[0];
pedir("POST", "/attendances/intentions/professional/me", {
  client_name: "Outra Pessoa",
  serviceItemIds: pedido.service_item_ids,
  desiredTime: pedido.desired_time,
  // O profissional leu o aviso de conflito (o proprio pedido pode contar) e marcou assim mesmo.
  confirm_conflict: true
}, token);
console.log("horario ocupado: " + pedido.desired_time);
