import fs from "fs";
import path from "path";

// status-bar-visivel (CLI-6): a etapa 36 tira os prints do topo do Perfil (forest, ícones claros)
// e do Início (claro, ícones escuros) para o André; as telas de topo forest usam a barra clara.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 36 — barra de status no Perfil", () => {
  const etapa = ler(".maestro/etapas/36_barra_de_status_no_perfil.yaml");
  const avulsa = ler(".maestro/avulsas/36_barra_de_status_no_perfil.yaml");

  it("a avulsa prepara uma conta logada e roda a etapa 36", () => {
    expect(avulsa).toMatch(/ETAPA: "36"/);
    expect(avulsa).toMatch(/CONTA: "1"/);
    expect(avulsa).toMatch(/etapas\/36_barra_de_status_no_perfil\.yaml/);
  });

  it("a etapa manda ao André o print do Perfil e o do Início", () => {
    expect(etapa).toContain('NOME: "36_perfil_barra_clara"');
    expect(etapa).toContain('NOME: "36_inicio_barra_escura"');
    expect(etapa).toContain('id: "busca-home"');
  });

  it("escolhe o Claro antes dos dois prints, tira um no Escuro e devolve o Automático", () => {
    const ordem = ["tema-claro", "36_perfil_barra_clara", "36_inicio_barra_escura", "tema-escuro", "36_perfil_no_escuro", "tema-automatico"];
    const onde = ordem.map((t) => etapa.indexOf(t));
    expect(onde.every((i) => i > 0)).toBe(true);
    expect(onde).toEqual([...onde].sort((x, y) => x - y));
  });

  it("as telas de topo forest usam a barra clara", () => {
    expect(ler("src/screens/Settings.tsx")).toContain("useBarraDeStatusClaraNaTela(isAuthenticated)");
    expect(ler("src/components/PreparingServer.tsx")).toContain("<BarraDeStatusClara />");
    expect(ler("src/components/EnquadrarFoto.tsx")).toContain("<BarraDeStatusClara />");
  });

  it("a bateria roda a 36 por padrão", () => {
    expect(ler(".maestro/bateria.sh")).toMatch(/ETAPAS_PADRAO="[^"]*\b35 36\b[^"]*"/);
  });
});
