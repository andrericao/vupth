// deixar-agindo (DEC-539/559, etapa 56): o profissional deixa o produto agir, muda o tempo e revisa, pela API.
//
// Entradas (env do runScript): API, SENHA, EMAIL_PROF, ACAO
//   preparar: LOJA_ID — com a chave deixar_agindo ligada, cria o servico de 60 min com 15 de aplicacao.
//             Saidas: output.AGINDO_LIGADO ("sim"|"nao") e output.SERVICO_AGINDO. A chave so se le: quem liga e o Andre.
//   agir:     ATENDIMENTO_ID, MINUTOS — deixa agir por MINUTOS
//   mudar:    ATENDIMENTO_ID, MINUTOS — quanto falta a partir de agora
//   revisar:  ATENDIMENTO_ID — volta para a mao do profissional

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

// Um login so na etapa inteira, por causa do 429.
if (!output.TOKEN_PROF_AGINDO) {
  output.TOKEN_PROF_AGINDO = pedir("POST", "/auth/login", { email: EMAIL_PROF, password: SENHA }).tokens.access_token;
}
var token = output.TOKEN_PROF_AGINDO;

if (ACAO === "preparar") {
  output.AGINDO_LIGADO = (pedir("GET", "/features/me", null, token).enabled || []).indexOf("deixar_agindo") >= 0 ? "sim" : "nao";
  if (output.AGINDO_LIGADO === "sim") {
    output.SERVICO_AGINDO = pedir("POST", "/establishment/" + LOJA_ID + "/service-items", {
      establishmentId: LOJA_ID,
      serviceItemType: "CORTE_MAQUINA",
      customName: "Quimica " + output.TAG,
      price: 42.9,
      pro_receives: 40,
      base_price: 40,
      estimatedMinutes: 60,
      application_minutes: 15
    }, token).id;
  }
} else if (ACAO === "agir") {
  pedir("PATCH", "/attendances/" + ATENDIMENTO_ID + "/process", { minutes: Number(MINUTOS) }, token);
} else if (ACAO === "mudar") {
  pedir("PATCH", "/attendances/" + ATENDIMENTO_ID + "/processing-time", { minutes: Number(MINUTOS) }, token);
} else if (ACAO === "revisar") {
  pedir("PATCH", "/attendances/" + ATENDIMENTO_ID + "/review", null, token);
} else {
  throw new Error("ACAO deve ser preparar, agir, mudar ou revisar, veio: " + ACAO);
}
