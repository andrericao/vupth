import fs from "fs";
import path from "path";

// conferencia-por-print (CLI-11, André 10/10): o teste manual vira print. Cada item do teste manual do Client ganha
// um print do apoio/para_o_andre.yaml na etapa que já chega à tela, com o nome do item no O_QUE; a bateria junta
// em logs/<rodada>/para-o-andre/ e a equipe diz passou/falhou em ✅ Prontos.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

const PRINTS: [string, string, string][] = [
  [".maestro/etapas/03_loja.yaml", "03_tela_da_loja", "horario-de-funcionamento-visivel"],
  [".maestro/etapas/33_queda_ao_ir_para_o_final.yaml", "33_fila_aguardando", "fila-aguardando-do-mockup"],
  [".maestro/etapas/28_exclusao_de_conta.yaml", "28_modal_excluir_conta", "excluir-conta-codigo-aleatorio"],
  [".maestro/etapas/28_exclusao_de_conta.yaml", "28_entrar_depois_de_excluir", "destino-ao-excluir-conta"],
];

describe("conferência por print (CLI-11), lote 2", () => {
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
