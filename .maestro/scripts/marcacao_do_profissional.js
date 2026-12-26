// horario-marcado-pelo-profissional (DEC-299, etapa 57): o profissional marca amanha um cliente sem app, pela API
// (o "Marcar horario" do Partner), e desmarca no fim.
//
// Entradas (env do runScript): API, SENHA, EMAIL_PROF, ACAO
//   marcar:    SERVICO_ID, HORA ("11:00"). Saida: output.MARCACAO_ID
//   desmarcar: MARCACAO_ID. Roda no onFlowComplete: nunca derruba a etapa, so escreve no log.

function pedir(metodo, url, corpo, token) {
  var headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = "Bearer " + token;
  // 429 do staging (limite de logins): espera o tempo que ele pede e tenta de novo, ate 3 vezes.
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

function entrar() {
  return pedir("POST", "/auth/login", { email: EMAIL_PROF, password: SENHA }).tokens.access_token;
}

if (ACAO === "marcar") {
  var hoje = new Date();
  var partes = String(HORA).split(":");
  var quando = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1, Number(partes[0]), Number(partes[1]), 0, 0);
  // Sem confirm_conflict: se o Backend achar que a hora esta fora do expediente, a etapa para aqui.
  output.MARCACAO_ID = pedir("POST", "/attendances/intentions/professional/me", {
    client_name: "Cliente do Caderno",
    serviceItemIds: [SERVICO_ID],
    desiredTime: quando.toISOString()
  }, entrar()).id;
} else if (ACAO === "desmarcar") {
  if (MARCACAO_ID) {
    try {
      pedir("DELETE", "/attendances/intentions/professional/me/" + MARCACAO_ID, null, entrar());
      console.log("marcacao do profissional: desmarcada");
    } catch (e) { console.log("marcacao do profissional: ficou (" + e + ")"); }
  }
} else {
  throw new Error("ACAO deve ser marcar ou desmarcar, veio: " + ACAO);
}
