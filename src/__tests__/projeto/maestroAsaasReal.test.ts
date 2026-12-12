import fs from "fs";
import path from "path";

// maestro-asaas-real (CLI-32, DEC-332/337): a avulsa 38 confere a cobrança Pix do gateway e para antes de pagar.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 38 — Asaas real, acompanhado", () => {
  const avulsa = ler(".maestro/avulsas/38_asaas_real.yaml");

  it("o modal mostra o Pix do gateway, sem a faixa de teste, e o Copiar Pix funciona", () => {
    expect(avulsa).toMatch(/id: "pix-do-gateway"/);
    expect(avulsa).toMatch(/assertNotVisible:\s*\n\s*id: "pagamento-de-teste"/);
    expect(avulsa).toMatch(/id: "pix-copiar"[\s\S]*visible: "Copiado"/);
  });

  it("para antes de pagar: nunca toca no Já paguei e fecha no fim", () => {
    expect(avulsa).not.toContain("pix-ja-paguei");
    expect(avulsa.trimEnd().endsWith('label: "38.14 · fecha o modal, sem pagar"')).toBe(true);
  });

  it.each(["38_cobranca_pix_real", "38_pix_copiado"])("tira o print %s", (nome) => {
    expect(avulsa).toMatch(new RegExp(`NOME: "${nome}"\\n\\s*O_QUE: ".*\\(maestro-asaas-real\\)\\."`));
  });

  it("fica fora da bateria padrão (roda só quando o André ligar o Asaas)", () => {
    expect(ler(".maestro/bateria.sh")).not.toMatch(/ETAPAS_PADRAO="[^"]*\b38\b/);
  });
});
