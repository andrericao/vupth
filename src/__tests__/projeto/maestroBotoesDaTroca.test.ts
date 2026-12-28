import fs from "fs";
import path from "path";

// botoes-na-notificacao (DEC-321/333): a avulsa 37 confere na gaveta o pedido de troca com Trocar e Recusar e
// toca nos dois. Fica fora da bateria padrão até o BAK-17 (categoria TROCA no SWAP_OFFER_CREATED) estar no staging.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 37 — botões do pedido de troca", () => {
  const avulsa = ler(".maestro/avulsas/37_botoes_da_troca.yaml");
  const script = ler(".maestro/scripts/fila_pela_api.js");

  it("o segundo cliente pede a troca pela API e o pedido é desfeito no fim", () => {
    expect(avulsa).toMatch(/ACAO: "oferta-de-fora"/);
    expect(avulsa).toMatch(/onFlowComplete:[\s\S]*ACAO: "cancelar-oferta"[\s\S]*ACAO: "sair-da-ativa"[\s\S]*---/);
    expect(script).toMatch(/ACAO === "oferta-de-fora"[\s\S]*"\/swap-offers"[\s\S]*direction: "EARLIER"/);
    expect(script).toMatch(/ACAO === "cancelar-oferta"[\s\S]*"DELETE", "\/swap-offers\/" \+ OFERTA_ID/);
  });

  // bateria 2026-12-25_004723 (37.T3): sem entrar na fila pela tela, o app nunca pedia o token de push.
  it("entra na fila pela tela e permite as notificações antes de conferir o token", () => {
    const entra = avulsa.indexOf('id: "primary-queue"');
    const permite = avulsa.indexOf('label: "37.AA');
    const sai = avulsa.indexOf('label: "37.AB');
    expect(entra).toBeGreaterThan(0);
    expect(permite).toBeGreaterThan(entra);
    expect(sai).toBeGreaterThan(permite);
    expect(avulsa.indexOf('label: "37.T3')).toBeGreaterThan(sai);
  });

  it("confere os dois botões, toca em Recusar e depois em Trocar", () => {
    const recusar = avulsa.indexOf('text: "Recusar"\n    label: "37.07');
    const trocar = avulsa.indexOf('text: "Trocar"\n    label: "37.12');
    expect(recusar).toBeGreaterThan(0);
    expect(trocar).toBeGreaterThan(recusar);
    expect(avulsa).toContain('visible: "Troca feita"');
  });

  it.each(["37_troca_trocar_recusar", "37_troca_recusada", "37_troca_feita"])("tira o print %s", (nome) => {
    expect(avulsa).toMatch(new RegExp(`NOME: "${nome}"\\n\\s*O_QUE: ".*\\(botoes-na-notificacao\\)\\."`));
  });

  it("fica fora da bateria padrão até o BAK-17", () => {
    expect(ler(".maestro/bateria.sh")).not.toMatch(/ETAPAS_PADRAO="[^"]*\b37\b/);
  });
});
