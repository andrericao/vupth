// teste-apaga-o-que-criou (DEC-469, André 22/12): no fim de cada etapa avulsa, apaga as contas que ELA criou no
// staging, pelo mesmo fluxo de exclusão do app (DELETE /profile/delete/me com a senha), nunca por atalho no banco.
// Só as contas da TAG da etapa (prop_c<TAG>, client_c<TAG>...); as fixas de teste ficam.
// Nunca derruba a etapa: conta que não existe, que a própria etapa já apagou (28) ou desativou (29), ou que o
// Backend recusa apagar agora (409 ACCOUNT_DELETE_NOT_ALLOWED), só vira uma linha no log.
//
// Entradas (env do runScript): API, SENHA, TAG; opcional: EXTRA (e-mails a mais, separados por vírgula)
// Saída: output.LIMPEZA = "apagadas N, ficaram M"

var PREFIXOS = ["client_c", "client_o", "client_t", "prop_c", "fila_c"];

function tentar(metodo, url, corpo, token) {
  var headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = "Bearer " + token;
  try {
    return http.request(API + url, { method: metodo, headers: headers, body: corpo ? JSON.stringify(corpo) : undefined });
  } catch (e) {
    return { status: 0, body: String(e) };
  }
}

function apagar(email) {
  // A 16b troca a senha para Teste@1234: a segunda tentativa e com ela.
  var senha = SENHA;
  var login = tentar("POST", "/auth/login", { email: email, password: senha });
  if (login.status === 401) {
    senha = "Teste@1234";
    login = tentar("POST", "/auth/login", { email: email, password: senha });
  }
  if (login.status !== 200) return "sem login (" + login.status + ")";
  var token = json(login.body).tokens.access_token;
  var r = tentar("DELETE", "/profile/delete/me", { current_password: senha }, token);
  if (r.status === 204 || r.status === 200) return "apagada";
  return "ficou (" + r.status + " " + String(r.body || "").slice(0, 80) + ")";
}

var tag = typeof TAG !== "undefined" && TAG ? String(TAG) : "";
var emails = [];
if (tag) PREFIXOS.forEach(function (p) { emails.push(p + tag + "@teste.com"); });
if (typeof EXTRA !== "undefined" && EXTRA) {
  String(EXTRA).split(",").forEach(function (e) { if (e.trim()) emails.push(e.trim()); });
}

var apagadas = 0;
var ficaram = 0;
emails.forEach(function (email) {
  var r = apagar(email);
  if (r === "apagada") apagadas++;
  else if (r.indexOf("ficou") === 0) ficaram++;
  console.log("limpeza: " + email + " -> " + r);
});
output.LIMPEZA = "apagadas " + apagadas + ", ficaram " + ficaram;
console.log("limpeza da TAG " + (tag || "(sem TAG)") + ": " + output.LIMPEZA);
