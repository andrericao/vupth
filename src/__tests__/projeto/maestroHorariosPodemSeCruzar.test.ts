import fs from "fs";
import path from "path";
import { PODEM_SE_CRUZAR } from "@domain/attendance/cruzamento";

// cliente-em-duas-lojas (DEC-599): a etapa 66 confere o aviso do dia, as saídas dele e o Mantido.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 66 — horários que passaram a cruzar", () => {
  const etapa = ler(".maestro/etapas/66_horarios_podem_se_cruzar.yaml");
  const avulsa = ler(".maestro/avulsas/66_horarios_podem_se_cruzar.yaml");

  it("a loja A tem 60 min, e a B só aceita solicitação amanhã", () => {
    expect(avulsa.indexOf('MINUTOS: "60"')).toBeGreaterThan(-1);
    expect(avulsa.indexOf('MINUTOS: "60"')).toBeLessThan(avulsa.indexOf('ACAO: "marcar"'));
    expect(avulsa.indexOf('SEM_SEMANA: "1"')).toBeGreaterThan(-1);
    expect(avulsa.indexOf('SEM_SEMANA: "1"')).toBeLessThan(avulsa.indexOf('ACAO: "solicitar"'));
    expect(avulsa).toContain("output.EMAIL_CONSULTA = 'prop_c' + output.TAG + 'b@teste.com'");
  });

  it("espera os 2 min do servidor antes de a loja B aceitar", () => {
    expect(ler(".maestro/scripts/duas_lojas.js")).toContain("Number(output.MARCADO_EM) + 130000");
    expect(etapa.indexOf('ACAO: "esperar"')).toBeGreaterThan(-1);
    expect(etapa.indexOf('ACAO: "esperar"')).toBeLessThan(etapa.indexOf("ACAO: accept"));
  });

  it("os textos e os ids são os do app, e a etapa nunca desiste", () => {
    expect(etapa).toContain(`text: "${PODEM_SE_CRUZAR}"`);
    const modal = ler("src/components/ModalDeCruzamento.tsx");
    for (const id of ["cruzamento-mudar", "cruzamento-x", "cruzamento-desistir", "cruzamento-desistir-sim", "cruzamento-voltar", "cruzamento-manter"]) {
      expect(etapa).toContain(`id: "${id}"`);
      expect(modal).toContain(`testID="${id}"`);
    }
    expect(modal).toContain("testID={`cruzamento-${etapa}`}");
    expect(modal).toContain("testID={`cruzamento-horario-${formatClockTime(h)}`}");
    expect(etapa).not.toMatch(/tapOn:\n\s*id: "cruzamento-desistir-sim"/);
  });
});
