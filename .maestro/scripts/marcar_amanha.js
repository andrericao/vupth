// horarios-a-partir-do-fim-do-anterior (DEC-475, etapa 52): dois clientes marcam amanha pela API, as HORAS dadas.
// As contas client_o<TAG> e client_t<TAG> sao apagadas por limpar_contas.js (DEC-469).
//
// Entradas (env do runScript): API, SENHA, TAG, PROF_ID, SERVICO_ID, HORAS ("00:00,02:30", ate duas)
// Saida: output.DIA_MARCADO (o numero do dia de amanha)

function pedir(metodo, url, corpo, token) {
  var headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = "Bearer " + token;
  // 429 do staging (limite de logins, baterias seguidas — Partner, 11/10): espera
  // o tempo que ele pede ("try again in N s") e tenta de novo, ate 3 vezes.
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

// cpf-do-cliente (DEC-522): com o Asaas ligado, fila e agenda pedem o CPF. O numero e de teste e serve a todas as
// contas. Backend anterior (404): segue sem ele.
function informarCpf(token) {
  try { pedir("PUT", "/clients/me/cpf", { cpf: "52998224725" }, token); } catch (e) { console.log("CPF nao informado: " + e); }
}

var hoje = new Date();
var amanha = function (h, m) { return new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1, h, m, 0, 0); };
String(HORAS).split(",").forEach(function (hora, i) {
  var email = ["client_o", "client_t"][i] + TAG + "@teste.com";
  var partes = hora.trim().split(":");
  pedir("POST", "/auth/register", { email: email, password: SENHA });
  var token = pedir("POST", "/auth/login", { email: email, password: SENHA }).tokens.access_token;
  pedir("PATCH", "/profile/general-infos", { first_name: "Marcado " + (i + 1) }, token);
  informarCpf(token);
  pedir("POST", "/attendances/intentions", {
    professionalId: PROF_ID,
    serviceItemIds: [SERVICO_ID],
    desiredTime: amanha(Number(partes[0]), Number(partes[1])).toISOString()
  }, token);
});
output.DIA_MARCADO = String(amanha(0, 0).getDate());
