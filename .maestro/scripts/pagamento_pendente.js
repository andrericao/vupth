// Pagamento pendente para as etapas 55 (contestar-nao-recebi, DEC-304) e 59 (confirmar-ou-contestar-recebi), pela API
// do staging.
// ACAO "criar": o cliente entra na fila, o profissional atende e finaliza SEM receber (o pagamento fica PENDING).
// ACAO "recusar": o profissional responde "Não recebi" ao "Já paguei" do cliente.
// ACAO "receber": o profissional responde "Recebi"; o cliente confirma ou contesta no app.
//
// Entradas (env do runScript): ACAO, API, SENHA, EMAIL_CLIENTE, EMAIL_PROF; criar: PROF_ID, LOJA_ID, SERVICO_ID;
// recusar e receber: ATENDIMENTO_ID
// Saida (criar): output.ATENDIMENTO_ID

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
// cpf-do-cliente (DEC-522): com o Asaas ligado, a fila pede o CPF. O numero e de teste e serve a todas as contas.
// Backend anterior (404): segue sem ele.
function informarCpf(token) {
  try { pedir("PUT", "/clients/me/cpf", { cpf: "52998224725" }, token); } catch (e) { console.log("CPF nao informado: " + e); }
}
function entrar(email) {
  return pedir("POST", "/auth/login", { email: email, password: SENHA }).tokens.access_token;
}

var tokenProf = entrar(EMAIL_PROF);
if (ACAO === "criar") {
  var token = entrar(EMAIL_CLIENTE);
  informarCpf(token);
  var feito = pedir("POST", "/attendances", { professionalId: PROF_ID, establishmentId: LOJA_ID, serviceItemIds: [SERVICO_ID] }, token);
  // codigo-de-inicio (DEC-303): com a chave ligada o inicio pede o codigo, que so o cliente le; desligada, vai sem ele.
  var codigo = null;
  try { codigo = pedir("GET", "/attendances/" + feito.id + "/start-code", null, token).code; } catch (e) { console.log("sem codigo de inicio: " + e); }
  pedir("PATCH", "/attendances/" + feito.id + "/start", codigo ? { code: codigo } : null, tokenProf);
  pedir("PATCH", "/attendances/" + feito.id + "/finish", { payment_received: false }, tokenProf);
  // Sem a nota, o convite "Como foi com …?" cobre a tela; se falhar, o fluxo segue.
  try { pedir("POST", "/attendances/" + feito.id + "/rating", { score: 5 }, token); } catch (e) { console.log("nota nao enviada: " + e); }
  output.ATENDIMENTO_ID = feito.id;
} else if (ACAO === "recusar") {
  pedir("POST", "/attendances/" + ATENDIMENTO_ID + "/payment/refuse", null, tokenProf);
} else if (ACAO === "receber") {
  pedir("POST", "/attendances/" + ATENDIMENTO_ID + "/payment/confirm", null, tokenProf);
} else {
  throw new Error("ACAO deve ser criar, recusar ou receber, veio: " + ACAO);
}
