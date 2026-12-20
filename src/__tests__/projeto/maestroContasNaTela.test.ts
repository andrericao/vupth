import fs from "fs";
import path from "path";

// contas-na-tela (DEC-315, André 11/12): depois do teste de fluxo do Backend (#155), o Maestro confere na tela os
// valores calculados: o preço do serviço (R$ 40 ao profissional -> R$ 42,90), a multa de saída (0 a 30 min -> R$ 5)
// e a multa somada ao total na escolha seguinte.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, ".maestro/etapas", f), "utf8");

describe("contas na tela (DEC-315)", () => {
  it("a 05 confere o valor do serviço na fila e a multa de R$ 5,00 na caixa de saída", () => {
    const etapa = ler("05_entra_e_sai_com_multa.yaml");
    expect(etapa).toContain('text: "R\\\\$.42,90"');
    expect(etapa).toContain('text: "R\\\\$.5,00 de multa no próximo atendimento\\\\."');
  });

  it("a 06 confere o total dos serviços e a multa somada", () => {
    const etapa = ler("06_multa_no_total.yaml");
    expect(etapa).toMatch(/id: "servicos-valor-cheio"\n\s+text: "R\\\\\$\.42,90"/);
    expect(etapa).toContain('text: "\\\\+ R\\\\$.5,00"');
  });

  it("o valor da loja de teste é o que as asserções esperam", () => {
    const loja = fs.readFileSync(path.join(ROOT, ".maestro/scripts/loja_aberta.js"), "utf8");
    // sem PRECO e BASE (só a foto da apresentação os passa), valem os de sempre
    expect(loja).toMatch(/var preco = [^;]*: 42\.9;/);
    expect(loja).toMatch(/var base = [^;]*: 40;/);
    expect(loja).toMatch(/price: preco,\s*pro_receives: base,\s*base_price: base,/);
  });
});
