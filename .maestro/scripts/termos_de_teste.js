// Apaga a leitura dos termos da conta de teste do Client (DEC-350, Backend rota-de-teste-dos-termos):
// DELETE /test/terms-reading com o token da conta: 200 {user_id, removed, required}. A rota so existe no
// staging; 404 (rota sem deploy) pula a etapa (PULADO-TERMOS), nao falha. required=false (a versao exigida
// e a de base, que toda conta nova ja leu no cadastro) tambem pula: a tela dos termos nao abriria.
//
// Entradas (env do runScript): API, SENHA, EMAIL_CLIENTE
// Saidas (output): TERMOS_OK = "1" (a conta agora precisa ler) ou "0"; TERMOS_MOTIVO

output.TERMOS_OK = "0";
output.TERMOS_MOTIVO = "";
var login = http.request(API + "/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: EMAIL_CLIENTE, password: SENHA }),
});
if (login.status >= 300) throw new Error("POST /auth/login -> " + login.status + " " + login.body);
var token = json(login.body).tokens.access_token;
var r = http.request(API + "/test/terms-reading", {
  method: "DELETE",
  headers: { Authorization: "Bearer " + token },
});
if (r.status === 200) {
  if (json(r.body).required === true) output.TERMOS_OK = "1";
  else output.TERMOS_MOTIVO = "a versão exigida no staging é a de base (required=false)";
} else if (r.status === 404) {
  output.TERMOS_MOTIVO = "a rota /test/terms-reading não está no ar";
} else {
  throw new Error("DELETE /test/terms-reading -> " + r.status + " " + r.body);
}
