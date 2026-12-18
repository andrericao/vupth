import fs from "fs";
import path from "path";

// limpar-dados-ao-sair (DEC-419): a etapa 46 sai da conta com a fila ativa e confere o visitante.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("etapa 46: sair da conta", () => {
  const etapa = ler(".maestro/etapas/46_sair_da_conta.yaml");

  it("abre Atendimentos antes de sair: com a aba montada é que a fila voltava", () => {
    expect(etapa.indexOf('text: "Atendimentos"')).toBeLessThan(etapa.indexOf('id: "logout"'));
  });

  it("confere o Início e Atendimentos do visitante, e de novo com o app reaberto", () => {
    const depois = etapa.slice(etapa.indexOf("dialogo-botao-destrutivo"));
    expect(depois.match(/id: "card-da-fila"/g)).toHaveLength(2);
    expect(depois).toContain('visible: "Nenhum atendimento em andamento"');
    expect(depois.indexOf("stopApp")).toBeLessThan(depois.lastIndexOf('id: "card-da-fila"'));
  });

  it("os textos e ids existem nas telas", () => {
    expect(ler("src/screens/Settings.tsx")).toContain('testID="logout"');
    expect(ler("src/screens/Attendances.tsx")).toContain("Nenhum atendimento em andamento");
    expect(ler("src/screens/Attendances.tsx")).toContain("EM ANDAMENTO");
    expect(ler("src/screens/Home.tsx")).toContain("Cadastrar");
  });

  it("entra na fila pela API, desfaz no fim e roda na bateria completa", () => {
    const avulsa = ler(".maestro/avulsas/46_sair_da_conta.yaml");
    expect(avulsa.indexOf('ACAO: "sair-da-ativa"')).toBeGreaterThan(avulsa.indexOf('ACAO: "entrar"'));
    expect(ler(".maestro/bateria.sh")).toMatch(/ETAPAS_PADRAO="[^"]*\b46\b/);
  });
});
