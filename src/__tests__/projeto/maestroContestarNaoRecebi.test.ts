import fs from "fs";
import path from "path";

// contestar-nao-recebi (DEC-304, CLI-21): a etapa 55 vai do pagamento pendente ate o formulario, sem enviar (o envio
// manda e-mail de verdade a equipe do VUPTH).
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 55 — contestar o não recebi", () => {
  const etapa = ler(".maestro/etapas/55_contestar_nao_recebi.yaml");
  const script = ler(".maestro/scripts/pagamento_pendente.js");
  const telas = ["src/components/ModalDePagamento.tsx", "src/components/ContestarNaoRecebi.tsx"].map(ler).join("\n");

  it("cada id do pagamento que a etapa usa existe na tela", () => {
    const ids = [...etapa.matchAll(/id: "([a-z-]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(5);
    for (const id of new Set(ids)) expect(telas).toMatch(new RegExp(`testID=(\\{[^}\\n]*)?"${id}"`));
    expect(ler("src/screens/Attendances.tsx")).toContain("testID={`pagar-${p.attendance_id}`}");
    expect(ler("src/domain/pagamento/pendencia.ts")).toContain("Aguardando o profissional confirmar");
  });

  it("nunca toca em Enviar contestação", () => {
    expect(etapa).not.toMatch(/tapOn:\n\s*(id: "contestar-nao-recebi-enviar"|text: "Enviar contestação")/);
  });

  it("o atendimento termina sem receber, e a recusa vem depois do Já paguei", () => {
    expect(script).toContain('"/finish", { payment_received: false }');
    expect(script).toContain('"/payment/refuse"');
    expect(etapa.indexOf('ACAO: "recusar"')).toBeGreaterThan(etapa.indexOf('id: "pix-ja-paguei"\n    label: "55.06'));
  });

  // DEC-531: finalizar sem receber ja e um "Não recebi"; o novo "Já paguei" tira o contestar ate a proxima recusa.
  it("o contestar aparece antes do Já paguei, some com ele e volta com a recusa", () => {
    const some = etapa.indexOf('assertNotVisible:\n    id: "contestar-nao-recebi"');
    expect(etapa.indexOf('assertVisible:\n    id: "contestar-nao-recebi"\n    label: "55.05')).toBeGreaterThan(-1);
    expect(some).toBeGreaterThan(etapa.indexOf('label: "55.06'));
    expect(some).toBeLessThan(etapa.indexOf('ACAO: "recusar"'));
  });

  it("depois da recusa, fecha e abre o app e o contestar continua lá (contestar-some-ao-fechar)", () => {
    const reabriu = etapa.indexOf("- stopApp", etapa.indexOf('ACAO: "recusar"'));
    expect(reabriu).toBeGreaterThan(-1);
    expect(etapa.indexOf("- launchApp", reabriu)).toBeGreaterThan(reabriu);
    expect(etapa.slice(reabriu)).not.toContain("clearState: true");
    expect(etapa.slice(reabriu)).toMatch(/visible:\n\s*id: "contestar-nao-recebi"\n/);
  });

  it("a avulsa limpa o que criou", () => {
    expect(ler(".maestro/avulsas/55_contestar_nao_recebi.yaml")).toMatch(/onFlowComplete:[\s\S]*limpar\.yaml[\s\S]*---/);
  });
});
