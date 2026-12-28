import fs from "fs";
import path from "path";

// faixa-de-tolerancia-para-quem-vira-a-vez (André, 08/11; Backend 85730dc): o 1º vai para o final pela API e o
// cliente do app, que sobe a 1º, vê a faixa sem custo e o caminho para Opções.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 33 — queda brusca ao ir para o final", () => {
  const etapa = ler(".maestro/etapas/33_queda_ao_ir_para_o_final.yaml");
  const avulsa = ler(".maestro/avulsas/33_queda_ao_ir_para_o_final.yaml");
  const script = ler(".maestro/scripts/fila_pela_api.js");
  const telas = ler("src/components/FaixaDaTolerancia.tsx") + ler("src/screens/QueueStatus.tsx");

  it("a avulsa põe dois clientes na fila: o outro em 1º e o do app em 2º", () => {
    expect(avulsa).toMatch(/ETAPA: "33"/);
    expect(avulsa).toMatch(/LOJA: "1"/);
    expect(avulsa).toContain("scripts/cliente.js");
    expect(avulsa.indexOf("EMAIL_CLIENTE: ${output.EMAIL_OUTRO}")).toBeLessThan(avulsa.indexOf("EMAIL_CLIENTE: ${output.EMAIL_CLIENTE}"));
    expect(avulsa).toMatch(/etapas\/33_queda_ao_ir_para_o_final\.yaml/);
  });

  it("o script manda o 1º para o final pela rota do app", () => {
    expect(script).toContain('ACAO === "final"');
    expect(script).toContain("/move-to-end");
  });

  it("a etapa confere a faixa e Opções com ids que o app tem", () => {
    expect(etapa).toContain('ACAO: "final"');
    for (const id of ["faixa-da-tolerancia", "queue-options", "card-da-fila"]) {
      expect(etapa).toContain(`id: "${id}"`);
    }
    expect(telas).toContain('testID="faixa-da-tolerancia"');
    expect(telas).toContain('testID="queue-options"');
    expect(etapa).toContain("Você pode sair da fila sem custo até");
    expect(ler("src/components/FaixaDaTolerancia.tsx")).toContain("Você pode sair da fila sem custo até");
  });

  // bateria 2026-12-12_054843 (33.10): o aviso "Sua vez adiantou" chegou tarde e cobria a faixa.
  it("fecha o aviso da queda que chega tarde antes de procurar a faixa", () => {
    const fecha = etapa.indexOf('label: "33.09b');
    expect(fecha).toBeGreaterThan(0);
    expect(fecha).toBeLessThan(etapa.indexOf('label: "33.10'));
    expect(etapa).toMatch(/visible: "Sua vez adiantou\.\*"\n\s*commands:\n\s*- pressKey: back/);
  });

  // bateria 2026-12-24_220543 (33.10): o Ok confirma a chegada e encerra a janela sem multa (DEC-128); a faixa sumia.
  it("nunca toca no Ok do aviso da queda: ele encerra a janela, e a faixa some", () => {
    expect(etapa).not.toMatch(/text: "Ok"/);
    expect(etapa).not.toContain("queda-brusca-ok");
  });

  it("a bateria roda a 33 por padrão", () => {
    expect(ler(".maestro/bateria.sh")).toMatch(/ETAPAS_PADRAO="[^"]*\b32 33\b[^"]*"/);
  });
});
