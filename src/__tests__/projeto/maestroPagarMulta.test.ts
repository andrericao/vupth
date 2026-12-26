import { readFileSync } from "fs";
import { join } from "path";

// recursos-sem-teste (CLI-30, DEC-592): a etapa 63 abre o "Pagar multa" no celular e nunca paga.
const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("etapa 63 — pagar multa", () => {
  const etapa = ler(".maestro/etapas/63_pagar_multa.yaml");
  const avulsa = ler(".maestro/avulsas/63_pagar_multa.yaml");

  it("todo id que a etapa procura existe no app", () => {
    const app = ler("src/components/ModalDePagarMulta.tsx") + ler("src/components/QrDoPix.tsx") + ler("src/screens/ServiceSelection.tsx");
    const ids = [...etapa.matchAll(/id: "([^"$]+)"/g)].flatMap((m) => m[1].split("|"));
    expect(ids).toEqual(expect.arrayContaining(["pagar-multa-abrir", "pagar-multa-valor", "pagar-multa-erro", "qr-do-pix"]));
    for (const id of ids) expect(app).toContain(`testID="${id}"`);
  });

  it("semeia duas multas e confere a soma delas", () => {
    expect(etapa.match(/multa_de_teste\.js/g)).toHaveLength(2);
    expect(etapa).toContain("R\\\\$.10,00");
  });

  it("a avulsa prepara a loja e a conta, e limpa no fim", () => {
    expect(avulsa).toMatch(/ETAPA: "63"[\s\S]*LOJA: "1"[\s\S]*CONTA: "1"/);
    expect(avulsa).toMatch(/onFlowComplete:[\s\S]*apoio\/limpar\.yaml/);
  });
});
