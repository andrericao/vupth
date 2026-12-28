// cliente-em-duas-lojas (DEC-599, etapas 65 e 66): o CLIENTE da etapa marca, ou solicita, um horario de amanha pela API.
//
// Entradas (env do runScript): API, SENHA, EMAIL_CLIENTE, ACAO ("marcar"|"solicitar"|"esperar"), PROF_ID, SERVICO_ID, HORA ("00:30")
//   esperar: so espera ate passarem 130 s do "marcar". O servidor nao manda o aviso do dia a quem marcou ha menos de
//     2 min (o app ja avisou antes de confirmar).
//   solicitar: tambem LOJA_ID. O dia do profissional tem de estar sem a semana montada (SEM_SEMANA no preparo).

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

// cpf-do-cliente (DEC-522): com o Asaas ligado, a agenda pede o CPF. O numero e de teste. Quem ja informou, repete sem erro.
function informarCpf(token) {
  try { pedir("PUT", "/clients/me/cpf", { cpf: "52998224725" }, token); } catch (e) { console.log("CPF nao informado: " + e); }
}

if (ACAO === "esperar") {
  var ate = Number(output.MARCADO_EM) + 130000;
  while (Date.now() < ate) {}
} else {
  var token = pedir("POST", "/auth/login", { email: EMAIL_CLIENTE, password: SENHA }).tokens.access_token;
  informarCpf(token);
  var hoje = new Date();
  var partes = String(HORA).split(":");
  var quando = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1, Number(partes[0]), Number(partes[1]), 0, 0).toISOString();
  if (ACAO === "marcar") {
    pedir("POST", "/attendances/intentions", { professionalId: PROF_ID, serviceItemIds: [SERVICO_ID], desiredTime: quando }, token);
    output.MARCADO_EM = String(Date.now());
  } else if (ACAO === "solicitar") {
    pedir("POST", "/attendances/cut-requests", {
      professionalId: PROF_ID, establishmentId: LOJA_ID, serviceItemIds: [SERVICO_ID], desiredTime: quando
    }, token);
  } else {
    throw new Error("ACAO deve ser marcar, solicitar ou esperar, veio: " + ACAO);
  }
}
