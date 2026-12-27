import fs from "fs";
import path from "path";

// conferencia-por-print (DEC-333): a avulsa 40 tira o print da tela da troca com o app aberto (#207) e do
// "Troca feita" com o aviso de chegada (#208), que antes se conferiam à mão.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 40 — tela da troca por print", () => {
  const avulsa = ler(".maestro/avulsas/40_tela_da_troca.yaml");

  it("o segundo cliente pede a troca pela API e tudo é desfeito no fim", () => {
    expect(avulsa).toMatch(/ACAO: "oferta-de-fora"/);
    expect(avulsa).toMatch(/onFlowComplete:[\s\S]*ACAO: "cancelar-oferta"[\s\S]*ACAO: "sair-da-ativa"[\s\S]*---/);
  });

  it("confere a tela (hoje, com a troca, Aceitar), recusa e depois aceita", () => {
    for (const id of ["convite-de-troca", "convite-hoje", "convite-horario", "convite-aceitar"]) expect(avulsa).toContain(`id: "${id}"`);
    const recusar = avulsa.indexOf('id: "convite-recusar"');
    const aceitar = avulsa.indexOf('tapOn:\n    id: "convite-aceitar"');
    expect(recusar).toBeGreaterThan(0);
    expect(aceitar).toBeGreaterThan(recusar);
    expect(avulsa).toContain('visible: "Troca feita"');
  });

  it.each(["40_tela_da_troca", "40_troca_recusada", "40_troca_aceita", "40_barra_sem_a_troca"])("tira o print %s", (nome) => {
    expect(avulsa).toMatch(new RegExp(`NOME: "${nome}"\\n\\s*O_QUE: ".+"`));
  });

  // modal-antes-de-push (DEC-305): com o app aberto, o pedido não fica na barra do celular.
  it("no fim abre a gaveta, confere que o pedido não está nela e a fecha", () => {
    expect(avulsa).toMatch(/troca_aceita[\s\S]*40\.30 ·[\s\S]*assertNotVisible:\n\s*text: "Troca de posição"[\s\S]*fechar_cortina\.yaml/);
  });

  it("não fica na bateria padrão (roda com ETAPAS=\"40\", como a 37)", () => {
    expect(ler(".maestro/bateria.sh")).not.toMatch(/ETAPAS_PADRAO="[^"]* 40[ "]/);
  });
});
