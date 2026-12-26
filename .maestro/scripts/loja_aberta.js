// Monta, pela API do staging, uma loja ABERTA com um profissional TRABALHANDO
// e um servico — o papel do app do Partner, para a bateria do client nao
// depender dele. Solo shop: o dono e o proprio profissional.
//
// Entradas (env do runScript): API, SENHA, TAG
// Opcionais (foto do passo a passo, DEC-436): NOME_LOJA, NOME_PROF, NOME_SERVICO e PRECO com BASE (o que o
//   profissional recebe), para a tela sair com nomes apresentaveis; CHAVE_PIX (telefone). Sem eles, os nomes de teste de sempre.
//   SEM_SEMANA "1" (abrir-loja-libera-o-dia, DEC-456): o profissional NAO monta a semana; so a loja abre.
//   FOLGA "1" (folga-sem-solicitacao, DEC-461): a semana e montada com o dia de depois de amanha fechado.
//   EXPEDIENTE "10:00-13:00" (agenda-so-no-expediente, CLI-18): o expediente do profissional AMANHA; a loja segue o dia todo.
//   MINUTOS (horarios-a-partir-do-fim-do-anterior, DEC-475): a duracao do servico; sem ele, 30.
// Saidas: output.DIA_ABERTO (com FOLGA ou EXPEDIENTE) e output.DIA_FOLGA (com FOLGA), output.LOJA, output.LOJA_ID, output.PROF, output.PROF_ID,
//         output.SERVICO_ID, output.EMAIL_PROF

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

// Cada papel novo (OWNER, PROFESSIONAL) so vale no token depois do refresh.
function renovar(refresh) {
  return pedir("POST", "/auth/refresh", { refresh_token: refresh });
}

var loja = typeof NOME_LOJA !== "undefined" && NOME_LOJA ? NOME_LOJA : "Loja C" + TAG;
var prof = typeof NOME_PROF !== "undefined" && NOME_PROF ? NOME_PROF : "Prof" + TAG;
var corte = typeof NOME_SERVICO !== "undefined" && NOME_SERVICO ? NOME_SERVICO : "Corte " + TAG;
var preco = typeof PRECO !== "undefined" && PRECO ? Number(PRECO) : 42.9;
var base = typeof BASE !== "undefined" && BASE ? Number(BASE) : 40;
var email = "prop_c" + TAG + "@teste.com";

pedir("POST", "/auth/register", { email: email, password: SENHA });
var sessao = pedir("POST", "/auth/login", { email: email, password: SENHA }).tokens;

var est = pedir("POST", "/establishment/quick-create", { name: loja, serviceType: "BARBER" }, sessao.access_token);
sessao = renovar(sessao.refresh_token);

// Sem horario a loja nao abre (422 ESTABLISHMENT_HOURS_REQUIRED). O dia todo,
// para a bateria rodar a qualquer hora (perto da meia-noite, o bateria.sh espera).
// contatos-na-loja (DEC-405): a loja de teste tem telefone e Instagram, para a etapa 03 conferir as duas linhas.
pedir("PATCH", "/establishment/" + est.id + "/general-infos", { opening_time: "00:00", closing_time: "23:59", phone: "(11) 3333-4444", instagram: "@lojadeteste" }, sessao.access_token);

var p = pedir("POST", "/professional/quick-create", { name: prof, establishmentId: est.id, specialty: "Corte" }, sessao.access_token);
sessao = renovar(sessao.refresh_token);

var servico = pedir("POST", "/establishment/" + est.id + "/service-items", {
  establishmentId: est.id,
  serviceItemType: "CORTE_MAQUINA",
  customName: corte,
  // preco-sobre-o-total (DEC-54): R$ 40 para o profissional, sem absorcao —
  // o cliente paga 42,90 (o menor X,90 em que preco - 4% - 2% >= 40). O preco
  // antigo leva 422 do Backend novo. Os mesmos campos do preparo.js do Partner.
  price: preco,
  pro_receives: base,
  base_price: base,
  estimatedMinutes: typeof MINUTOS !== "undefined" && MINUTOS ? Number(MINUTOS) : 30
}, sessao.access_token);

// abrir-dia-sem-semana (Backend dce1562): sem a semana montada, o cliente so solicita e nao agenda
// direto. A agenda repete o horario da loja: passar dele leva 422 PROFESSIONAL_HOURS_OUTSIDE_ESTABLISHMENT.
var dias = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"].map(function (dia) {
  return { day: dia, closed: false, opens: "00:00", closes: "23:59" };
});
// folga-sem-solicitacao (DEC-461, etapa 51): depois de amanha e folga; amanha segue aberto, para comparar.
if (typeof FOLGA !== "undefined" && FOLGA === "1") {
  var hoje = new Date();
  var amanha = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1);
  var folga = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 2);
  dias[(folga.getDay() + 6) % 7] = { day: dias[(folga.getDay() + 6) % 7].day, closed: true, opens: null, closes: null };
  output.DIA_ABERTO = String(amanha.getDate());
  output.DIA_FOLGA = String(folga.getDate());
}
// agenda-so-no-expediente (CLI-18, etapa 57): amanha o profissional atende menos horas do que a loja abre.
if (typeof EXPEDIENTE !== "undefined" && EXPEDIENTE) {
  var agora = new Date();
  var diaCurto = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1);
  var faixa = String(EXPEDIENTE).split("-");
  dias[(diaCurto.getDay() + 6) % 7] = { day: dias[(diaCurto.getDay() + 6) % 7].day, closed: false, opens: faixa[0], closes: faixa[1] };
  output.DIA_ABERTO = String(diaCurto.getDate());
}
// abrir-loja-libera-o-dia (DEC-456, etapa 49): sem a semana, so a loja aberta libera o dia de hoje.
if (!(typeof SEM_SEMANA !== "undefined" && SEM_SEMANA === "1")) {
  pedir("PUT", "/professional/me/hours/weekly", { days: dias }, sessao.access_token);
}

// O profissional nasce com Almoco 12:00 e Janta 18:00 (dias uteis). Perto da hora o Partner abre "Hora da
// janta" por cima da Fila (21b, 17/12 18:09, PJ1.02c), e a Janta tira do dia a refeicao da 39 depois das
// 15:00 (39.10). A loja de teste fica sem refeicoes. A listagem e do dia: hoje e daqui a 2 dias pegam as de
// dias uteis tambem no fim de semana.
var refeicoes = "/api/v1/professionals/" + p.id + "/intervals";
var tiradas = {};
[0, 2].forEach(function (mais) {
  var dia = new Date(Date.now() + mais * 86400000).toISOString().slice(0, 10);
  (pedir("GET", refeicoes + "?date=" + dia, null, sessao.access_token) || []).forEach(function (r) {
    if (!r.intervalId || tiradas[r.intervalId]) return;
    pedir("DELETE", refeicoes + "/" + r.intervalId, null, sessao.access_token);
    tiradas[r.intervalId] = true;
  });
});
console.log("refeicoes tiradas: " + Object.keys(tiradas).length);

// Chave Pix do profissional, quando a etapa a passa (ficticia): tipo telefone, titular = o profissional.
if (typeof CHAVE_PIX !== "undefined" && CHAVE_PIX) {
  pedir("PUT", "/professional/me/pix", { key_type: "PHONE", key: CHAVE_PIX, holder_name: prof }, sessao.access_token);
}

// Trabalhando: a loja abre sozinha (open_status derivado, S1 fatia 2).
pedir("PATCH", "/professional/me/status", { status: "WORKING" }, sessao.access_token);
// loja-nasce-fechada-e-reset (Backend 5f00a07): o profissional nasce com a fila fechada e ela so abre na mao.
// Idempotente: no staging de antes do deploy, a fila ja nasce aberta e nada muda.
pedir("PATCH", "/professional/me/accepting-new", { value: true }, sessao.access_token);

output.LOJA = loja;
output.LOJA_ID = est.id;
output.PROF = prof;
output.PROF_ID = p.id;
output.SERVICO_ID = servico.id;
output.EMAIL_PROF = email;
