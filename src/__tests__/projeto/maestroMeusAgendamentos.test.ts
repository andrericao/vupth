import fs from "fs";
import path from "path";

// DEC-326 (André 11/12): ver-meus-agendamentos confere por print os filtros e o filtro Hoje.
const ROOT = path.resolve(__dirname, "../../..");
const etapa = fs.readFileSync(path.join(ROOT, ".maestro/etapas/07_agendar_pela_barra.yaml"), "utf8");

describe("ver-meus-agendamentos no Maestro (DEC-326)", () => {
  it.each(["07_meus_agendamentos_filtros", "07_filtro_hoje"])("tira o print %s", (nome) => {
    expect(etapa).toMatch(new RegExp(`NOME: "${nome}"\\n\\s*O_QUE: ".*\\(ver-meus-agendamentos\\)\\."`));
  });

  it("o print dos filtros vem antes do toque em Hoje e o do Hoje, depois", () => {
    const toque = etapa.indexOf('id: "filtro-agendamentos-HOJE"');
    expect(etapa.indexOf("07_meus_agendamentos_filtros")).toBeLessThan(toque);
    expect(etapa.indexOf("07_filtro_hoje")).toBeGreaterThan(toque);
  });
});
