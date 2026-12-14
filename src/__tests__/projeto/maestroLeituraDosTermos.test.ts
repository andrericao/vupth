import fs from "fs";
import path from "path";

// leitura-obrigatoria-dos-termos (CLI-25, DEC-324/325; rota de teste DEC-350): a avulsa 41 apaga a leitura da
// conta pelo DELETE /test/terms-reading e confere a tela que cobre o app até o "Li". Pula sem a rota ou sem
// termos novos (required=false). Fica fora da bateria padrão, como a 37 e a 40.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 41 — leitura obrigatória dos termos", () => {
  const avulsa = ler(".maestro/avulsas/41_leitura_dos_termos.yaml");
  const script = ler(".maestro/scripts/termos_de_teste.js");

  it("apaga a leitura pela rota de teste e só segue com required=true", () => {
    expect(script).toMatch(/"\/test\/terms-reading", \{\s*method: "DELETE"/);
    expect(script).toMatch(/json\(r\.body\)\.required === true\) output\.TERMOS_OK = "1"/);
    expect(script).toMatch(/r\.status === 404/);
    expect(avulsa).toMatch(/true: \$\{output\.TERMOS_OK != '1'\}[\s\S]*PULADO-TERMOS/);
  });

  it("confere a tela, o Voltar que não passa dela e o Li que a tira de vez", () => {
    const tela = avulsa.indexOf('label: "41.04');
    const voltar = avulsa.indexOf("pressKey: back");
    const li = avulsa.indexOf('id: "portao-dos-termos-li"\n          label: "41.09');
    const naoVolta = avulsa.indexOf('label: "41.13');
    expect(tela).toBeGreaterThan(0);
    expect(voltar).toBeGreaterThan(tela);
    expect(li).toBeGreaterThan(voltar);
    expect(naoVolta).toBeGreaterThan(li);
  });

  it("tira o print da tela dos termos", () => {
    expect(avulsa).toMatch(/NOME: "41_termos_novos"\n\s*O_QUE: ".*\(leitura-obrigatoria-dos-termos\)\."/);
  });

  it("fica fora da bateria padrão", () => {
    expect(ler(".maestro/bateria.sh")).not.toMatch(/ETAPAS_PADRAO="[^"]*\b41\b/);
  });
});
