import fs from "fs";
import path from "path";

// DEC-326 (André 11/12): aceite-agendado confere por print o card "Agendado para dd/MM às HH:mm".
const ROOT = path.resolve(__dirname, "../../..");
const etapa = fs.readFileSync(path.join(ROOT, ".maestro/etapas/07_agendar_pela_barra.yaml"), "utf8");

describe("aceite-agendado no Maestro (DEC-326)", () => {
  it("espera o card Agendado para e tira o print 07_agendado_para", () => {
    expect(etapa).toContain('element: "Agendado para [0-9]{2}/[0-9]{2} às [0-9]{2}:[0-9]{2}.*"');
    expect(etapa).toMatch(/NOME: "07_agendado_para"\n\s*O_QUE: ".*\(aceite-agendado\)\."/);
  });

  it("o print vem depois do card", () => {
    expect(etapa.indexOf("07_agendado_para")).toBeGreaterThan(etapa.indexOf("07.09 ·"));
  });
});
