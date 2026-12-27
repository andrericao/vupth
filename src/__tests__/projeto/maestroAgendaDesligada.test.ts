import fs from "fs";
import path from "path";
import { avisoDoPedidoAgendado } from "@domain/queue/pedidoDeCorte";
import { MENSAGEM_AGENDA_DESLIGADA } from "@domain/schedule/encaixe";

// agenda-desligada-leva-a-solicitar (DEC-583 e 588): a etapa 64 desliga a agenda com a janela aberta e solicita.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 64 — agenda desligada com a janela aberta", () => {
  const etapa = ler(".maestro/etapas/64_agenda_desligada.yaml");
  const avulsa = ler(".maestro/avulsas/64_agenda_desligada.yaml");

  it("a avulsa monta a semana e passa o profissional para só agenda, o único que tem o toggle", () => {
    expect(avulsa).toMatch(/ETAPA: "64"/);
    expect(avulsa).not.toMatch(/SEM_SEMANA/);
    expect(avulsa.indexOf("scripts/so_agenda.js")).toBeGreaterThan(-1);
    expect(avulsa.indexOf("scripts/so_agenda.js")).toBeLessThan(avulsa.indexOf("apoio/abrir_a_loja.yaml"));
    expect(ler(".maestro/scripts/so_agenda.js")).toContain('{ mode: "AGENDA_ONLY" }');
    expect(ler(".maestro/scripts/desligar_agenda.js")).toContain('"/professional/me/hours/today", { agenda_released: false }');
  });

  it("escolhe a hora, desliga, tenta agendar, lê o aviso e solicita sem escolher de novo", () => {
    const passos = ["64.04", "64.05", "64.06", "64.07", "64.08", "64.09", "64.10", "64.11", "64.12"].map((p) => etapa.indexOf(`label: "${p} ·`));
    expect(passos.every((p) => p > 0)).toBe(true);
    expect([...passos].sort((a, b) => a - b)).toEqual(passos);
    expect(etapa.slice(passos[1])).not.toContain('id: "horario-');
  });

  it("depois, o aceite do pedido para hoje traz o aviso do app, com o horário (DEC-484)", () => {
    const aviso = avisoDoPedidoAgendado({ professionalName: "Ana" }, Date.UTC(2026, 11, 27, 18), Date.UTC(2026, 11, 27, 12));
    const texto = /text: "(.*aceitou.*)"/.exec(etapa)![1];
    expect(etapa).toContain(`notVisible: "${aviso.titulo}"`);
    expect(aviso.mensagem).toMatch(new RegExp(`^${texto}$`));
    expect(etapa.indexOf("ACAO: accept")).toBeGreaterThan(etapa.indexOf('label: "64.12 ·'));
    expect(etapa.indexOf("ACAO: accept")).toBeLessThan(etapa.indexOf('label: "64.16 ·'));
  });

  it("a frase e os ids são os do app", () => {
    expect(etapa).toContain(`visible: "${MENSAGEM_AGENDA_DESLIGADA}"`);
    const telas = ler("src/components/ScheduleModal.tsx") + ler("src/screens/ServiceSelection.tsx");
    for (const id of ["primary-schedule", "agenda-nao-liberada", "confirmar-agendamento"]) {
      expect(etapa).toContain(`id: "${id}"`);
      expect(telas).toContain(`testID="${id}"`);
    }
  });
});
