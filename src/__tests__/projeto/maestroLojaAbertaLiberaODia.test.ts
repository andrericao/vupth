import fs from "fs";
import path from "path";

// abrir-loja-libera-o-dia (DEC-456, altera a DEC-302): a etapa 49 trava que, com a loja aberta no dia, o cliente
// agenda direto, mesmo com o profissional sem a semana montada.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 49 — loja aberta libera o dia", () => {
  const etapa = ler(".maestro/etapas/49_loja_aberta_libera_o_dia.yaml");
  const avulsa = ler(".maestro/avulsas/49_loja_aberta_libera_o_dia.yaml");

  it("a avulsa monta a loja aberta sem a semana do profissional", () => {
    expect(avulsa).toMatch(/ETAPA: "49"/);
    expect(avulsa).toMatch(/LOJA: "1"/);
    expect(avulsa).toMatch(/SEM_SEMANA: "1"/);
    expect(avulsa).toMatch(/etapas\/49_loja_aberta_libera_o_dia\.yaml/);
  });

  it("o preparo passa o SEM_SEMANA à loja_aberta.js, que só então pula a semana", () => {
    expect(ler(".maestro/apoio/preparo.yaml")).toMatch(/SEM_SEMANA: "\$\{typeof SEM_SEMANA/);
    const script = ler(".maestro/scripts/loja_aberta.js");
    const pulo = script.indexOf('SEM_SEMANA === "1"');
    const semana = script.indexOf('"/professional/me/hours/weekly"');
    expect(pulo).toBeGreaterThan(-1);
    expect(semana).toBeGreaterThan(pulo);
  });

  it("os ids do fluxo existem no modal de agendar", () => {
    const modal = ler("src/components/ScheduleModal.tsx");
    for (const id of ["agenda-nao-liberada", "barra-de-encaixe", "confirmar-agendamento"]) {
      expect(etapa).toContain(`id: "${id}"`);
      expect(modal).toContain(`testID="${id}"`);
    }
    expect(modal).toContain('"Solicitar agendamento"');
  });

  it("sem o Solicitar, agenda direto e tira os dois prints, nesta ordem", () => {
    const printDoModal = etapa.indexOf("NOME: \"49_hoje_com_a_loja_aberta\"");
    const semSolicitar = etapa.indexOf('id: "agenda-nao-liberada"');
    const agendou = etapa.indexOf('visible: "Agendado"');
    const printDoAgendado = etapa.indexOf("NOME: \"49_agendado_direto\"");
    expect(printDoModal).toBeGreaterThan(-1);
    expect(semSolicitar).toBeGreaterThan(printDoModal);
    expect(agendou).toBeGreaterThan(semSolicitar);
    expect(printDoAgendado).toBeGreaterThan(agendou);
    expect(etapa).toMatch(/assertNotVisible:\s*\n\s*id: "agenda-nao-liberada"/);
  });

  it("depois, o dia não liberado (amanhã) segue só com a solicitação (DEC-460)", () => {
    const agendou = etapa.indexOf('visible: "Agendado"');
    const amanha = etapa.indexOf('text: "Dia \\\\d+"');
    const naoLiberado = etapa.indexOf('visible:\n      id: "agenda-nao-liberada"');
    const enviado = etapa.indexOf('visible: "Pedido enviado.*"');
    expect(amanha).toBeGreaterThan(agendou);
    expect(naoLiberado).toBeGreaterThan(amanha);
    expect(enviado).toBeGreaterThan(naoLiberado);
    expect(etapa).toContain('NOME: "49_amanha_nao_liberado"');
    expect(ler("src/components/DaySelector.tsx")).toContain("`Dia ${day.dayNumber}`");
  });

  it("a solicitação de amanhã só vira aceite quando o profissional aceita, e aí é agendamento, não fila", () => {
    const passos = ["49.22", "49.25", "49.27", "49.28", "49.29 ", "49.31", "49.32 "].map((p) => etapa.indexOf(`"${p}`));
    expect(passos.every((p) => p > -1)).toBe(true);
    expect([...passos].sort((a, b) => a - b)).toEqual(passos);
    expect(etapa).toMatch(/assertNotVisible:\s*\n\s*text: "Pedido aceito"/);
    expect(ler("src/screens/Attendances.tsx")).toContain("testID={`cancelar-pedido-${p.id}`}");
    expect(ler("src/domain/queue/pedidoDeCorte.ts")).toContain("`Aguardando resposta · ${quando}");
  });

  it("nenhuma linha mistura ${...} com outra chave: o Maestro lê até a última } da linha", () => {
    const comScript = etapa.split("\n").filter((l) => !l.trim().startsWith("#") && /^\s*(element|text|visible): .*\$\{/.test(l));
    expect(comScript.length).toBeGreaterThan(0);
    for (const l of comScript) expect(l.match(/\}/g)).toHaveLength(1);
  });

  it("fica fora da bateria padrão até o conserto do Backend chegar ao staging (BAK abrir-loja-libera-o-dia)", () => {
    expect(ler(".maestro/bateria.sh")).not.toMatch(/ETAPAS_PADRAO="[^"]*\b49\b/);
  });
});
