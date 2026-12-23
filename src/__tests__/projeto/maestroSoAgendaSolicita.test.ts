import fs from "fs";
import path from "path";

// solicitar-nos-dois-modos (DEC-484): a etapa 53 trava a regra em quem só usa agenda, do pedido ao dia liberado.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 53 — só agenda também recebe solicitação", () => {
  const etapa = ler(".maestro/etapas/53_so_agenda_solicita.yaml");
  const avulsa = ler(".maestro/avulsas/53_so_agenda_solicita.yaml");

  it("a avulsa monta o profissional sem a semana e o passa para só agenda", () => {
    expect(avulsa).toMatch(/ETAPA: "53"/);
    expect(avulsa).toMatch(/SEM_SEMANA: "1"/);
    expect(avulsa.indexOf("scripts/so_agenda.js")).toBeLessThan(avulsa.indexOf("apoio/abrir_a_loja.yaml"));
    expect(ler(".maestro/scripts/so_agenda.js")).toContain('"/professional/me/operation-mode", { mode: "AGENDA_ONLY" }');
  });

  it("solicita, o profissional aceita e o dia passa a agendar direto, nesta ordem", () => {
    const passos = ["53.03", "53.05", "53.06", "53.08", "53.09", "53.16", "53.17"].map((p) => etapa.indexOf(`label: "${p} ·`));
    expect(passos.every((p) => p > 0)).toBe(true);
    expect([...passos].sort((a, b) => a - b)).toEqual(passos);
  });

  it("os ids do fluxo existem nas telas", () => {
    const telas = ler("src/components/ScheduleModal.tsx") + ler("src/screens/ServiceSelection.tsx");
    for (const id of ["so-agenda", "primary-schedule", "agenda-nao-liberada", "confirmar-agendamento", "barra-de-encaixe"]) {
      expect(etapa).toContain(`id: "${id}"`);
      expect(telas).toContain(`testID="${id}"`);
    }
  });
});
