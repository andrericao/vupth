import fs from "fs";
import path from "path";

// pedir-encaixe (CLI-25, DEC-190): a chave nasce desligada; a etapa 06 confere que Atendimentos nao mostra o card.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 06 — encaixe desligado", () => {
  it("confere em Atendimentos que nao ha card de encaixe, com o id que o app tem", () => {
    const etapa = ler(".maestro/etapas/06_multa_no_total.yaml");
    expect(etapa).toContain('id: "encaixes"');
    expect(etapa.indexOf('id: "encaixes"')).toBeGreaterThan(etapa.indexOf("06.09 · espera multas-em-atendimentos"));
    expect(ler("src/components/CartoesDeEncaixe.tsx")).toContain('testID="encaixes"');
  });
});
