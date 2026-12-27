import fs from "fs";
import path from "path";
import { CRUZA_ENTRAR, CRUZA_MARCAR, CRUZA_TITULO } from "@domain/attendance/cruzamento";

// cliente-em-duas-lojas (DEC-599 e 600): a etapa 65 confere o aviso antes de marcar e antes de entrar na fila.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 65 — horário que cruza com o de outra loja", () => {
  const etapa = ler(".maestro/etapas/65_horario_que_cruza.yaml");
  const avulsa = ler(".maestro/avulsas/65_horario_que_cruza.yaml");

  it("marca na loja A, guarda-a e só então monta a loja B, com a conta dela na limpeza", () => {
    const ordem = ['ACAO: "marcar"', "output.LOJA_A = output.LOJA", "scripts/loja_aberta.js", "etapas/65_horario_que_cruza.yaml"].map((p) => avulsa.indexOf(p));
    expect(ordem.every((p) => p > 0)).toBe(true);
    expect([...ordem].sort((a, b) => a - b)).toEqual(ordem);
    expect(avulsa).toContain("output.EMAIL_CONSULTA = 'prop_c' + output.TAG + 'b@teste.com'");
  });

  it("usa os textos do app, e o X vem antes do Marcar mesmo assim", () => {
    for (const texto of [CRUZA_TITULO, CRUZA_MARCAR, CRUZA_ENTRAR]) expect(etapa).toContain(`visible: "${texto}"`);
    expect(etapa.indexOf("dialogo-fechar-x")).toBeLessThan(etapa.indexOf(`text: "${CRUZA_MARCAR}"`));
    expect(ler("src/components/DialogoVupth.tsx")).toContain('testID="dialogo-fechar-x"');
  });

  it("não toca em Entrar mesmo assim: a etapa acaba fora da fila da loja B", () => {
    expect(etapa).not.toContain(`text: "${CRUZA_ENTRAR}"`);
    expect(etapa.trimEnd().endsWith('sem entrar na fila"')).toBe(true);
  });
});
