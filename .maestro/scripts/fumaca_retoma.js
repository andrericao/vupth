// A 2a chamada da fumaca no emulador (fumaca-em-duas-chamadas): o Maestro nao guarda o output de uma chamada para a
// outra. A conta do profissional sai da TAG; os ids saem da API, como no clientes_na_fila.js do Partner.
//
// Entradas (env do runScript): API, SENHA, EMAIL_PROF
// Saidas: output.PROF_ID, output.SERVICO_ID

function pedir(metodo, url, corpo, token) {
  var headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = "Bearer " + token;
  // 429 do staging: espera o tempo que ele pede e tenta de novo, ate 3 vezes (o mesmo do loja_aberta.js).
  var r = null;
  for (var vez = 0; vez < 4; vez++) {
    r = http.request(API + url, { method: metodo, headers: headers, body: corpo ? JSON.stringify(corpo) : undefined });
    if (r.status !== 429 || vez === 3) break;
    var n = /in (\d+) s/.exec(r.body || "");
    var ate = Date.now() + ((n ? parseInt(n[1], 10) : 30) + 2) * 1000;
    while (Date.now() < ate) {}
  }
  if (r.status >= 300) throw new Error(metodo + " " + url + " -> " + r.status + " " + r.body);
  return r.body ? json(r.body) : null;
}

var token = pedir("POST", "/auth/login", { email: EMAIL_PROF, password: SENHA }).tokens.access_token;
var prof = pedir("GET", "/professional/me", null, token);
var servicos = pedir("GET", "/professional/" + prof.id + "/service-items", null, token);
if (!servicos || servicos.length === 0) throw new Error("o profissional da fumaca nao tem servico");

output.PROF_ID = prof.id;
output.SERVICO_ID = servicos[0].id;
