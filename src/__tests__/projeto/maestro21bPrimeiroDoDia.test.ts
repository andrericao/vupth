import fs from "fs";
import path from "path";

// maestro-21b-primeiro-do-dia (DEC-185, Backend c38ba90): o "Não chegou" do PRIMEIRO AGENDADO do dia recebe
// 409 LATE_TOO_EARLY até horário + 10 min. A regra só vale para quem tem horário agendado (desiredTime): o cliente
// da 21b entra na FILA pela API (POST /attendances, sem horário), então o Partner marca o atraso como sempre.
// Se a 21b passar a agendar, ela cai na trava e precisa de outro agendado antes.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 21b — fora da trava do primeiro agendado do dia", () => {
  it("a 21b entra na fila pela API (não agenda)", () => {
    const avulsa = ler(".maestro/avulsas/21b_conjunta_atraso.yaml");
    expect(avulsa).toContain("../scripts/fila_pela_api.js");
    expect(avulsa).toMatch(/ACAO: "entrar"/);
    expect(avulsa).not.toMatch(/desiredTime|agendar/i);
  });

  it("o entrar da fila_pela_api é POST /attendances sem horário agendado", () => {
    const script = ler(".maestro/scripts/fila_pela_api.js");
    const entrar = script.slice(script.indexOf('if (ACAO === "entrar")'), script.indexOf('} else if (ACAO === "sair")'));
    expect(entrar).toContain('pedir("POST", "/attendances"');
    expect(entrar).not.toMatch(/desiredTime|intentions/);
  });
});

// bateria 2026-11-13_090946 (celular): PJ2.05 e 13.04.
describe("Maestro 21b e 13 — o que a bateria de 13/11 ensinou", () => {
  it("a 21b espera o servidor liberar o Não chegou (no-show-status), não um tempo fixo", () => {
    const etapa = ler(".maestro/etapas/21b_conjunta_atraso.yaml");
    const script = ler(".maestro/scripts/fila_pela_api.js");
    expect(etapa).toContain('ACAO: "pode-marcar-falta"');
    expect(etapa).toContain("true: ${output.PODE_MARCAR !== 'sim'}");
    expect(etapa).toContain("21.07b · o servidor liberou o Não chegou");
    expect(etapa.indexOf("21.07b")).toBeLessThan(etapa.indexOf("21.08 · abre o Partner"));
    expect(etapa).not.toMatch(/times: 22/);
    expect(script).toContain('"/no-show-status"');
    expect(script).toContain("can_mark_no_show");
    // um login so do profissional (o staging limita logins: 429)
    expect(script).toContain("if (!output.TOKEN_PROF)");
  });

  it("a 13 fecha o app com killApp (o stopApp é force-stop e o Android não entrega o push)", () => {
    const avulsa = ler(".maestro/avulsas/13_push_da_vez.yaml");
    const fecha = avulsa.indexOf("13.01 · fecha o app");
    expect(avulsa.slice(fecha - 120, fecha)).toContain("- killApp:");
    expect(avulsa).not.toMatch(/^- stopApp:/m);
    expect(avulsa.indexOf("- pressKey: Home")).toBeLessThan(fecha);
  });

  // botoes-na-notificacao (DEC-321): o push da vez não tem mais botão; a 13 toca no corpo.
  it("a 13 toca no corpo do push da vez: sem o Ver minha vez e sem o OK", () => {
    const avulsa = ler(".maestro/avulsas/13_push_da_vez.yaml");
    expect(avulsa).toContain('label: "13.0C · toca na notificação"');
    // DEC-326: o assertNotVisible confere que o botão sumiu; o que não pode é tocar nele.
    expect(avulsa).not.toMatch(/tapOn:\s*\n\s*text: "Ver minha vez"/);
    expect(avulsa).not.toMatch(/text: "OK"/);
    expect(ler("src/domain/push.ts")).not.toContain("titulo: 'Ver minha vez'");
  });
});
