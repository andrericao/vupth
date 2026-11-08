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

describe("Maestro 07 — encaixe desligado no Agendar", () => {
  it("confere o menu sem Solicitar encaixe e a agenda sem os ocupados, com os ids que o app tem", () => {
    const etapa = ler(".maestro/etapas/07_agendar_pela_barra.yaml");
    expect(etapa).toContain('id: "more-option-encaixe"');
    expect(etapa).toContain('id: "horarios-ocupados"');
    expect(ler("src/screens/ServiceSelection.tsx")).toContain('key: "encaixe"');
    expect(ler("src/components/ScheduleModal.tsx")).toContain('testID="horarios-ocupados"');
  });
});

describe("Maestro 07 — Avisar se abrir vaga (DEC-191, sem chave)", () => {
  it("confere a opção no menu, com o id que a tela monta", () => {
    const etapa = ler(".maestro/etapas/07_agendar_pela_barra.yaml");
    expect(etapa).toMatch(/assertVisible:\s*\n\s*id: "more-option-vaga"/);
    expect(ler("src/screens/ServiceSelection.tsx")).toContain('key: "vaga"');
    expect(ler("src/components/MoreOptionsModal.tsx")).toContain("more-option-${");
  });
});
