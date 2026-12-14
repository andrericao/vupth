import fs from "fs";
import path from "path";

// conferencia-por-print (CLI-11, André 10/10): o teste manual vira print. Cada item do teste manual do Client ganha
// um print do apoio/para_o_andre.yaml na etapa que já chega à tela, com o nome do item no O_QUE; a bateria junta
// em logs/<rodada>/para-o-andre/ e a equipe diz passou/falhou em ✅ Prontos.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

const PRINTS: [string, string, string][] = [
  [".maestro/etapas/06_multa_no_total.yaml", "06_multas_em_atendimentos", "multas-teste-x-app"],
  [".maestro/etapas/07_agendar_pela_barra.yaml", "07_modal_agendar", "cancelar-cortado-no-agendar"],
  [".maestro/etapas/12_aparencia.yaml", "12_janela_do_tema", "tema-escuro-liberado"],
  [".maestro/etapas/32_contestar_multa.yaml", "32_modal_contestar_multa", "contestar-multa"],
];

describe("conferência por print (CLI-11), lote 1", () => {
  it.each(PRINTS)("%s tira o print %s do item %s", (arquivo, nome, item) => {
    const etapa = ler(arquivo);
    expect(etapa).toContain("file: ../apoio/para_o_andre.yaml");
    expect(etapa).toContain(`NOME: "${nome}"`);
    expect(etapa).toMatch(new RegExp(`O_QUE: ".*\\(${item}\\)\\."`));
  });

  it("o apoio grava o print com o prefixo que a bateria junta", () => {
    expect(ler(".maestro/apoio/para_o_andre.yaml")).toContain("takeScreenshot: para-o-andre_${NOME}");
    expect(ler(".maestro/bateria.sh")).toContain("para-o-andre_*.png");
  });
});
