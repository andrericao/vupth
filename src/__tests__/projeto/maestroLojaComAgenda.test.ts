import { readFileSync } from "fs";
import { join } from "path";

// abrir-dia-sem-semana (Backend dce1562): profissional sem a semana montada nao recebe agendamento
// direto, so solicitacao. A loja de teste dos fluxos precisa sair com a agenda disponibilizada.
const script = readFileSync(join(__dirname, "../../../.maestro/scripts/loja_aberta.js"), "utf8");

describe("loja_aberta.js monta a agenda do profissional", () => {
  it("chama o PUT da semana do profissional", () => {
    expect(script).toContain('pedir("PUT", "/professional/me/hours/weekly"');
  });

  it("manda os 7 dias", () => {
    ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"].forEach((dia) => {
      expect(script).toContain(`"${dia}"`);
    });
  });

  it("repete o horario da loja, para nao passar dele", () => {
    expect(script).toContain('opening_time: "00:00", closing_time: "23:59"');
    expect(script).toContain('opens: "00:00", closes: "23:59"');
  });

  // loja-nasce-fechada-e-reset (Backend 5f00a07): profissional novo nasce com a fila fechada.
  it("abre a fila depois de pôr o profissional para trabalhar", () => {
    const abre = script.indexOf('pedir("PATCH", "/professional/me/accepting-new", { value: true }');
    expect(abre).toBeGreaterThan(script.indexOf('"/professional/me/status"'));
  });

  it("monta a agenda antes de pôr o profissional para trabalhar", () => {
    expect(script.indexOf("/professional/me/hours/weekly")).toBeLessThan(script.indexOf("/professional/me/status"));
  });
});
