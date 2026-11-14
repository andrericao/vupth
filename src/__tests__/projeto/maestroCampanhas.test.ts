import fs from "fs";
import path from "path";

// campanhas de teste do Maestro (André, 25/10): tudo 10 (R$ 10,00, 10%, 6 meses); cupom do Client
// CMAESTRO10. Os fluxos 25 e 26 NÃO fixam valor nem código: acham a campanha pelo nome e leem o resto da
// tela, então trocar o valor ou o código no Painel não quebra a bateria.
const ler = (f: string) => fs.readFileSync(path.resolve(__dirname, "../../..", f), "utf8");

describe("Maestro 25 e 26 — campanhas de teste", () => {
  const cupom = ler(".maestro/etapas/25_campanha_cupom.yaml");
  const link = ler(".maestro/etapas/26_campanha_link.yaml");

  it("o cupom lê o código da tela e não o fixa", () => {
    expect(cupom).toContain("copyTextFrom");
    expect(cupom).toContain("output.CODIGO");
    expect(cupom).not.toMatch(/CMAESTRO10|PMAESTRO10/);
  });

  it("nenhum dos dois fixa o valor da campanha (R$ 10,00 ou 10%)", () => {
    for (const f of [cupom, link]) {
      expect(f).not.toMatch(/assert[^\n]*(R\$ ?10|10%)/i);
    }
  });

  it("cada fluxo acha a campanha pelo nome exato do Painel", () => {
    expect(cupom).toContain('"MAESTRO CLIENT CUPOM"');
    expect(link).toContain('"MAESTRO CLIENT LINK"');
  });

  // promocoes-em-secoes (André, 05/11): a campanha em que a pessoa está fica em Ativas e fora de Disponíveis.
  it("cupom e link conferem as seções: em Ativas, não em Disponíveis (ids das seções na tela)", () => {
    const tela = ler("src/screens/Promocoes.tsx");
    expect(tela).toContain('testID="cupons-meus"');
    expect(tela).toContain('testID="promocoes-disponiveis"');
    expect(tela).toContain('testID="promocoes-passadas"');
    for (const [f, nome] of [
      [cupom, "MAESTRO CLIENT CUPOM"],
      [link, "MAESTRO CLIENT LINK"],
    ]) {
      const naoDisponivel = new RegExp(`assertNotVisible:\\s*\\n\\s*text: "${nome}"\\s*\\n\\s*childOf:\\s*\\n\\s*id: "promocoes-disponiveis"`);
      expect(f).toMatch(naoDisponivel);
      expect(f).toContain('text: "Ativas"');
    }
    expect(cupom).toMatch(/text: "MAESTRO CLIENT CUPOM"\s*\n\s*childOf:\s*\n\s*id: "cupons-meus"/);
  });

  // campanhas-visual (CLI-4): a 25 confere o contador de Ativas, com o id que a tela tem.
  // campanhas-abas-no-topo (CLI-20): o contador mora na aba do topo; a 25 e a 26 tocam na aba Ativas.
  it("a 25 confere o contador de Ativas, com o id que a tela tem", () => {
    expect(cupom).toContain('id: "promocoes-ativas-contador"');
    const tela = ler("src/screens/Promocoes.tsx");
    expect(tela).toContain("testID={`${a.testID}-contador`}");
    expect(tela).toMatch(/rotulo: "Ativas", testID: "promocoes-ativas"/);
    expect(tela).toContain("testID={`aba-${a.testID}`}");
    expect(cupom).toContain('id: "aba-promocoes-ativas"');
    expect(ler(".maestro/etapas/26_campanha_link.yaml")).toContain('id: "aba-promocoes-ativas"');
  });
});
