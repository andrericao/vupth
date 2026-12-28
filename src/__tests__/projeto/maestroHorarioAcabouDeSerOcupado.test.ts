import fs from "fs";
import path from "path";
import { MENSAGEM_HORARIO_OCUPADO } from "@domain/schedule/encaixe";

// horario-ocupado-recusa (DEC-492): a etapa 67 ocupa o horário escolhido com a janela aberta e agenda outro.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 67 — o horário escolhido acabou de ser ocupado", () => {
  const etapa = ler(".maestro/etapas/67_horario_acabou_de_ser_ocupado.yaml");
  const avulsa = ler(".maestro/avulsas/67_horario_acabou_de_ser_ocupado.yaml");

  it("a avulsa não marca nada antes: quem ocupa é a etapa, com o horário já escolhido", () => {
    expect(avulsa).toMatch(/ETAPA: "67"/);
    expect(avulsa).not.toContain("marcar_amanha.js");
    const ocupa = etapa.indexOf("scripts/marcar_amanha.js");
    expect(ocupa).toBeGreaterThan(etapa.indexOf('label: "67.04 ·'));
    expect(ocupa).toBeLessThan(etapa.indexOf('label: "67.06 ·'));
    expect(etapa).toContain('HORAS: "00:00"');
  });

  it("lê a recusa, vê a lista sem o horário e agenda outro sem escolher dia nem serviço de novo", () => {
    const passos = ["67.07", "67.08", "67.09", "67.10", "67.11", "67.12", "67.13"].map((p) => etapa.indexOf(`label: "${p} ·`));
    expect(passos.every((p) => p > 0)).toBe(true);
    expect([...passos].sort((a, b) => a - b)).toEqual(passos);
    expect(etapa.slice(passos[0])).not.toMatch(/text: "Dia |more-option|servico-/);
  });

  it("a frase e os ids são os do app", () => {
    expect(etapa).toContain(`visible: "${MENSAGEM_HORARIO_OCUPADO}"`);
    const janela = ler("src/components/ScheduleModal.tsx");
    expect(janela).toContain('testID="confirmar-agendamento"');
    expect(janela).toContain("testID={`horario-${formatClockTime(h)}`}");
    expect(janela).toContain("Seu horário ficou para ${quando}.");
  });
});
