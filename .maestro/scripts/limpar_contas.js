// teste-apaga-o-que-criou (DEC-469, André 22/12): no fim de cada etapa avulsa, apaga as contas que ELA criou no
// staging, e a loja delas, pelo mesmo fluxo de exclusão dos apps (com a senha), nunca por atalho no banco.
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

// { token, senha } da conta, ou { falta: status } se o login não passa.
function entrar(email) {
  // A 16b troca a senha para Teste@1234: a segunda tentativa e com ela.
  var senha = SENHA;
  var login = tentar("POST", "/auth/login", { email: email, password: senha });
  if (login.status === 401) {
    senha = "Teste@1234";
    login = tentar("POST", "/auth/login", { email: email, password: senha });
  }
  if (login.status !== 200) return { falta: login.status };
  return { token: json(login.body).tokens.access_token, senha: senha };
}

function lista(url, token) {
  var r = tentar("GET", url, null, token);
  if (r.status !== 200) return [];
  var corpo = json(r.body);
  return corpo && corpo.length ? corpo : [];
}

// limpeza-apaga-a-loja (25/12): o Backend recusa apagar quem está na fila e o dono de loja (409). O cliente sai do que
// está em aberto; o que já começou, só o profissional encerra (depois, com o login dele).
var emCurso = [];
function sairDaFila(token) {
  lista("/attendances/client/me", token).forEach(function (a) {
    if (["FINISHED", "CANCELLED", "REMOVED", "NO_SHOW"].indexOf(a.status) >= 0) return;
    if (a.status === "IN_PROGRESS" || a.status === "PAUSED") { emCurso.push(a.id); return; }
    // Agendamento que ainda nao entrou na fila (27/12, etapa 64): sai por outra rota; pela da fila, a loja e as contas ficavam.
    if (a.status === "INTENTION") { tentar("DELETE", "/attendances/intentions/" + a.id, null, token); return; }
    tentar("PUT", "/attendances/" + a.id + "/cancel", {}, token);
  });
}

// As lojas DESTA conta, pelo mesmo pedido do Partner (DELETE /establishment/{id}, só o dono, com a senha).
function apagarLojas(conta) {
  emCurso.forEach(function (id) {
    tentar("PATCH", "/attendances/" + id + "/finish", { payment_received: true }, conta.token);
  });
  lista("/establishment/mine", conta.token).forEach(function (loja) {
    var r = tentar("DELETE", "/establishment/" + loja.id, { current_password: conta.senha }, conta.token);
    console.log("limpeza: loja " + loja.name + " -> " + (r.status === 204 || r.status === 200 ? "apagada"
      : "ficou (" + r.status + " " + String(r.body || "").slice(0, 160) + ")"));
  });
}

function apagar(conta) {
  if (!conta.token) return "sem login (" + conta.falta + ")";
  var token = conta.token;
  var senha = conta.senha;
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
var contas = emails.map(function (email) { return { email: email, conta: entrar(email) }; });
function doDono(c) { return c.email.indexOf("prop_") === 0; }
// Nesta ordem: os clientes saem da fila, o dono apaga a loja, e só então as contas.
contas.forEach(function (c) { if (c.conta.token && !doDono(c)) sairDaFila(c.conta.token); });
contas.forEach(function (c) { if (c.conta.token && doDono(c)) apagarLojas(c.conta); });
contas.forEach(function (c) {
  var email = c.email;
  var r = apagar(c.conta);
  if (r === "apagada") apagadas++;
  else if (r.indexOf("ficou") === 0) ficaram++;
  console.log("limpeza: " + email + " -> " + r);
});
output.LIMPEZA = "apagadas " + apagadas + ", ficaram " + ficaram;
console.log("limpeza da TAG " + (tag || "(sem TAG)") + ": " + output.LIMPEZA);
