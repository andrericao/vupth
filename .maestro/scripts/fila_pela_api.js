// O cliente entra ou sai da fila pela API (push-na-bateria): com o app
// FECHADO, o push so pode vir de algo feito fora dele.
//
// Entradas (env do runScript): API, SENHA, EMAIL_CLIENTE, ACAO ("entrar"|"sair")
//   entrar: PROF_ID, LOJA_ID, SERVICO_ID — saida: output.ATENDIMENTO_ID
//   sair:   ATENDIMENTO_ID (dentro da tolerancia, sem multa)
//   sair-da-ativa: cancela a entrada em aberto do cliente (feita pelo app)
//   final:  ATENDIMENTO_ID vai para o final da fila (faixa-de-tolerancia-para-quem-vira-a-vez)
//   concluir: EMAIL_PROF, PROF_ID, LOJA_ID, SERVICO_ID — o cliente entra e o profissional inicia e
//     finaliza: a conta ganha um atendimento FINISHED e deixa de ser isenta da multa (DEC-104; bateria
//     09/11 23:26, 05.13: a conta nova da 05 saia sem multa)
//   oferta-de-fora: PROF_ID, SERVICO_ID — quem esta FORA da fila pede para entrar por troca (POST /swap-offers,
//     EARLIER): quem esta na fila recebe o SWAP_OFFER_CREATED com Trocar e Recusar (botoes-na-notificacao,
//     DEC-321/333). Saida: output.OFERTA_ID
//   cancelar-oferta: OFERTA_ID — desfaz o pedido (DELETE /swap-offers/{id}); 404/409 (ja aceito ou expirado) passam
//   pode-marcar-falta: EMAIL_PROF, ATENDIMENTO_ID — pergunta ao servidor se o "Não chegou" ja vale
//     (GET /attendances/{id}/no-show-status). Saida: output.PODE_MARCAR ("sim"|"nao"). Nao entra com o
//     cliente; o token do profissional fica em output.TOKEN_PROF (um login so, por causa do 429).
//   iniciar, finalizar: EMAIL_PROF — o profissional inicia, ou finaliza sem marcar que recebeu, o atendimento em aberto
//     do cliente (telas-do-passo-a-passo, DEC-380). Opcionais: ATENDIMENTO_ID, quando o cliente tem mais de um em
//     aberto (aviso-de-outro-atendimento, etapa 60); RECEBIDO "1" finaliza marcando que recebeu
//   iniciar-sem-codigo: EMAIL_PROF, ATENDIMENTO_ID — o profissional inicia sem o codigo (DEC-303/441): o cliente
//     recebe o START_WITHOUT_CODE
//   ler-codigo: ATENDIMENTO_ID — o codigo que o servidor deu ao cliente. Saidas: output.CODIGO,
//     output.CODIGO_FALADO ("0 4 2", como o app o anuncia) e output.CODIGO_ERRADO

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

// cpf-do-cliente (DEC-522): com o Asaas ligado, fila e agenda pedem o CPF. O numero e de teste e serve a todas as
// contas. Backend anterior (404): segue sem ele.
function informarCpf(token) {
  try { pedir("PUT", "/clients/me/cpf", { cpf: "52998224725" }, token); } catch (e) { console.log("CPF nao informado: " + e); }
}

var token = ACAO === "pode-marcar-falta" ? null : pedir("POST", "/auth/login", { email: EMAIL_CLIENTE, password: SENHA }).tokens.access_token;
if (ACAO === "entrar" || ACAO === "concluir" || ACAO === "oferta-de-fora") informarCpf(token);
if (ACAO === "pode-marcar-falta") {
  // bateria 2026-11-13_090946 (PJ2.05): 11 min de relogio nao bastaram. A tolerancia conta do horario
  // COMUNICADO ao cliente (LateArrivalService.noShowAvailableAt), nao da entrada: quem sabe e o servidor.
  if (!output.TOKEN_PROF) output.TOKEN_PROF = pedir("POST", "/auth/login", { email: EMAIL_PROF, password: SENHA }).tokens.access_token;
  var falta = pedir("GET", "/attendances/" + ATENDIMENTO_ID + "/no-show-status", null, output.TOKEN_PROF);
  output.PODE_MARCAR = falta && falta.can_mark_no_show ? "sim" : "nao";
  console.log("no-show-status: pode=" + output.PODE_MARCAR + " motivo=" + (falta && falta.reason) + " faltam=" + (falta && falta.seconds_left) + "s");
} else if (ACAO === "iniciar-sem-codigo") {
  var tokenDoProf = pedir("POST", "/auth/login", { email: EMAIL_PROF, password: SENHA }).tokens.access_token;
  // O mesmo corpo do Partner (src/lib/codigoDeInicio.ts, SEM_CODIGO).
  pedir("PATCH", "/attendances/" + ATENDIMENTO_ID + "/start", { without_code: true, without_code_reason: "Sem código" }, tokenDoProf);
} else if (ACAO === "ler-codigo") {
  output.CODIGO = String(pedir("GET", "/attendances/" + ATENDIMENTO_ID + "/start-code", null, token).code);
  output.CODIGO_FALADO = output.CODIGO.split("").join(" ");
  output.CODIGO_ERRADO = output.CODIGO === "000" ? "111" : "000";
} else if (ACAO === "entrar") {
  var at = pedir("POST", "/attendances", {
    professionalId: PROF_ID,
    establishmentId: LOJA_ID,
    serviceItemIds: [SERVICO_ID]
  }, token);
  output.ATENDIMENTO_ID = at.id;
} else if (ACAO === "sair") {
  pedir("PUT", "/attendances/" + ATENDIMENTO_ID + "/cancel", null, token);
} else if (ACAO === "sair-da-ativa") {
  // A entrada veio pelo app (a 13 passa pela tela 10): sem o id na mao, cancela
  // o que ainda nao terminou.
  var meus = pedir("GET", "/attendances/client/me", null, token) || [];
  var fim = ["FINISHED", "CANCELLED", "REMOVED", "IN_PROGRESS", "NO_SHOW"];
  for (var i = 0; i < meus.length; i++) {
    if (fim.indexOf(meus[i].status) < 0) pedir("PUT", "/attendances/" + meus[i].id + "/cancel", null, token);
  }
} else if (ACAO === "iniciar" || ACAO === "finalizar") {
  var doCliente = pedir("GET", "/attendances/client/me", null, token) || [];
  var encerrados = ["FINISHED", "CANCELLED", "REMOVED", "NO_SHOW"];
  var qual = typeof ATENDIMENTO_ID !== "undefined" && ATENDIMENTO_ID ? ATENDIMENTO_ID : null;
  var aberto = doCliente.filter(function (a) { return encerrados.indexOf(a.status) < 0 && (!qual || a.id === qual); })[0];
  if (!aberto) throw new Error("o cliente nao tem atendimento em aberto");
  var tokenPro = pedir("POST", "/auth/login", { email: EMAIL_PROF, password: SENHA }).tokens.access_token;
  if (ACAO === "iniciar") {
    // codigo-de-inicio (DEC-303): com a chave ligada o inicio pede o codigo, que so o cliente le; desligada, vai sem ele.
    var codigo = null;
    try { codigo = pedir("GET", "/attendances/" + aberto.id + "/start-code", null, token).code; } catch (e) { console.log("sem codigo de inicio: " + e); }
    pedir("PATCH", "/attendances/" + aberto.id + "/start", codigo ? { code: codigo } : null, tokenPro);
  }
  else pedir("PATCH", "/attendances/" + aberto.id + "/finish", { payment_received: typeof RECEBIDO !== "undefined" && RECEBIDO === "1" }, tokenPro);
} else if (ACAO === "final") {
  // O da frente vai para o final: quem estava atras sobe (queda brusca, DEC-128; Backend 85730dc).
  pedir("PATCH", "/attendances/" + ATENDIMENTO_ID + "/move-to-end", null, token);
} else if (ACAO === "concluir") {
  var feito = pedir("POST", "/attendances", {
    professionalId: PROF_ID,
    establishmentId: LOJA_ID,
    serviceItemIds: [SERVICO_ID]
  }, token);
  var tokenProf = pedir("POST", "/auth/login", { email: EMAIL_PROF, password: SENHA }).tokens.access_token;
  pedir("PATCH", "/attendances/" + feito.id + "/start", null, tokenProf);
  // bateria 12/11 15:28 (05.10): finalizado sem receber, o corte ficava com "Pagamento pendente" e a conta
  // nao entra em fila com pendencia (lembrete-de-pendencia, DEC-78): o "Agora não" que cobria o "Entrar na
  // fila" era dessa caixa. O profissional finaliza dizendo que recebeu (payment_received: fica PAID).
  pedir("PATCH", "/attendances/" + feito.id + "/finish", { payment_received: true }, tokenProf);
  // O corte sem nota deixa a faixa "Como foi com …?" na tela: o cliente avalia aqui
  // (POST /attendances/{id}/rating); se a nota falhar, o fluxo segue.
  try { pedir("POST", "/attendances/" + feito.id + "/rating", { score: 5 }, token); } catch (e) { console.log("nota nao enviada: " + e); }
} else if (ACAO === "oferta-de-fora") {
  var oferta = pedir("POST", "/swap-offers", {
    professionalId: PROF_ID,
    serviceItemIds: [SERVICO_ID],
    direction: "EARLIER"
  }, token);
  output.OFERTA_ID = oferta.id;
} else if (ACAO === "cancelar-oferta") {
  try { pedir("DELETE", "/swap-offers/" + OFERTA_ID, null, token); } catch (e) { console.log("oferta nao cancelada: " + e); }
} else {
  throw new Error("ACAO deve ser entrar, sair, sair-da-ativa, final, concluir, oferta-de-fora, iniciar, iniciar-sem-codigo, ler-codigo, finalizar, cancelar-oferta ou pode-marcar-falta, veio: " + ACAO);
}
