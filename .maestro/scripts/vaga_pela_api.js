// testar-vaga-por-desistencia (DEC-591, etapa 62): os outros clientes da vaga, pela API. Quem está na tela é o cliente do app.
// A vaga só abre com tempo livre para o serviço mais curto: por isso o corte de 40 min (MINUTOS) e a barba de 30. Quem leva
// a barba deixa 10 min, menos que ela, e não abre outra vaga por cima do "Vaga preenchida".
//
// Entradas (env do runScript): API, SENHA, ACAO e
//   servico:     EMAIL_PROF, LOJA_ID. Cria a barba. Saida: output.BARBA_ID
//   entrar-dois: FRENTE, TRAS (e-mails novos), PROF_ID, LOJA_ID, SERVICO_ID. Os dois entram na fila, nesta ordem
//   monitorar:   MONITOR (e-mail novo), PROF_ID, LOJA_ID. Outro cliente, fora da fila, pede o aviso de vaga da barba
//   desistir:    o da frente sai da fila: quem estava atras sobe e a vaga abre
//   levar:       o MONITOR aceita a vaga antes do cliente do app
//   esvaziar:    quem ficou atras e o MONITOR saem da fila
// Os tokens ficam no output: um login por conta, por causa do 429.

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

function login(email) {
  return pedir("POST", "/auth/login", { email: email, password: SENHA }).tokens.access_token;
}

// cpf-do-cliente (DEC-522): com o Asaas ligado, a fila pede o CPF. O numero e de teste.
function informarCpf(token) {
  try { pedir("PUT", "/clients/me/cpf", { cpf: "52998224725" }, token); } catch (e) { console.log("CPF nao informado: " + e); }
}

function conta(email, nome) {
  pedir("POST", "/auth/register", { email: email, password: SENHA });
  var token = login(email);
  pedir("PATCH", "/profile/general-infos", { first_name: nome }, token);
  informarCpf(token);
  return token;
}

function entrar(token) {
  return pedir("POST", "/attendances", { professionalId: PROF_ID, establishmentId: LOJA_ID, serviceItemIds: [SERVICO_ID] }, token).id;
}

function sair(token) {
  var fim = ["FINISHED", "CANCELLED", "REMOVED", "IN_PROGRESS", "NO_SHOW"];
  (pedir("GET", "/attendances/client/me", null, token) || []).forEach(function (a) {
    if (fim.indexOf(a.status) < 0) pedir("PUT", "/attendances/" + a.id + "/cancel", null, token);
  });
}

if (ACAO === "servico") {
  output.BARBA_ID = pedir("POST", "/establishment/" + LOJA_ID + "/service-items", {
    establishmentId: LOJA_ID,
    serviceItemType: "BARBA",
    customName: "Barba",
    price: 42.9,
    pro_receives: 40,
    base_price: 40,
    estimatedMinutes: 30
  }, login(EMAIL_PROF)).id;
} else if (ACAO === "entrar-dois") {
  output.TOKEN_FRENTE = conta(FRENTE, "Frente");
  output.TOKEN_TRAS = conta(TRAS, "Atras");
  output.ATENDIMENTO_FRENTE = entrar(output.TOKEN_FRENTE);
  entrar(output.TOKEN_TRAS);
} else if (ACAO === "monitorar") {
  output.TOKEN_MONITOR = conta(MONITOR, "Monitor");
  pedir("POST", "/vacancy-watches", { establishment_id: LOJA_ID, professional_id: PROF_ID, service_type: "BARBA" }, output.TOKEN_MONITOR);
} else if (ACAO === "desistir") {
  pedir("PUT", "/attendances/" + output.ATENDIMENTO_FRENTE + "/cancel", null, output.TOKEN_FRENTE);
} else if (ACAO === "levar") {
  var vagas = pedir("GET", "/vacancies/me", null, output.TOKEN_MONITOR) || [];
  if (vagas.length !== 1) throw new Error("esperava 1 vaga oferecida ao outro cliente, veio " + vagas.length);
  pedir("POST", "/vacancies/" + vagas[0].id + "/accept", { service_item_id: output.BARBA_ID }, output.TOKEN_MONITOR);
} else if (ACAO === "esvaziar") {
  sair(output.TOKEN_TRAS);
  sair(output.TOKEN_MONITOR);
} else {
  throw new Error("ACAO deve ser servico, entrar-dois, monitorar, desistir, levar ou esvaziar, veio: " + ACAO);
}
