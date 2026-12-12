import fs from "fs";
import path from "path";

// DEC-326 (André 11/12): os recursos novos conferem por print no Maestro. botoes-na-notificacao (CLI-30):
// a notificação da vez chega sem o "Ver minha vez" e o toque no corpo abre a fila.
const ROOT = path.resolve(__dirname, "../../..");
const etapa = fs.readFileSync(path.join(ROOT, ".maestro/avulsas/13_push_da_vez.yaml"), "utf8");

describe("botoes-na-notificacao no Maestro (DEC-326)", () => {
  it("não toca mais no Ver minha vez e confere que ele sumiu", () => {
    expect(etapa).not.toMatch(/tapOn:\s*\n\s*text: "Ver minha vez"/);
    expect(etapa).toMatch(/assertNotVisible:\s*\n\s*text: "Ver minha vez"/);
  });

  it.each(["13_notificacao_sem_botao", "13_toque_abre_a_fila"])("tira o print %s", (nome) => {
    expect(etapa).toContain(`NOME: "${nome}"`);
    expect(etapa).toMatch(new RegExp(`NOME: "${nome}"\\n\\s*O_QUE: ".*\\(botoes-na-notificacao\\)\\."`));
  });
});
