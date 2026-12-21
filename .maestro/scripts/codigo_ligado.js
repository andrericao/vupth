// codigo-de-inicio-escondido (DEC-375): a chave do codigo de inicio esta ligada no servidor? So le, nunca muda.
// Entradas: API, SENHA, EMAIL_CLIENTE. Saida: output.CODIGO_LIGADO ("sim"|"nao")
var login = http.post(API + "/auth/login", {
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: EMAIL_CLIENTE, password: SENHA })
});
if (login.status >= 300) throw new Error("login -> " + login.status + " " + login.body);
var r = http.get(API + "/features/me", { headers: { Authorization: "Bearer " + json(login.body).tokens.access_token } });
if (r.status >= 300) throw new Error("/features/me -> " + r.status + " " + r.body);
output.CODIGO_LIGADO = (json(r.body).enabled || []).indexOf("codigo_de_inicio") >= 0 ? "sim" : "nao";
