import fs from "fs";
import path from "path";
import { TEXTO_DO_PEDIDO_ABERTO } from "@components/ChangeTurnModal";
import { myOfferText } from "@domain/queue/swap";
import { TROCA_FEITA_MENSAGEM, TROCA_FEITA_TITULO } from "@domain/queue/trocaFeita";

const ler = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

// trocar-de-lugar-pela-tela (CLI-21): a etapa 61 confere os textos e toca nos botões que o app tem.
describe("Maestro 61 — trocar de lugar", () => {
  const etapa = ler(".maestro/etapas/61_trocar_de_lugar.yaml");
  const avulsa = ler(".maestro/avulsas/61_trocar_de_lugar.yaml");
  const script = ler(".maestro/scripts/troca_pela_api.js");

  it("procura os textos do app", () => {
    for (const texto of [TEXTO_DO_PEDIDO_ABERTO, myOfferText("EARLIER"), TROCA_FEITA_TITULO, TROCA_FEITA_MENSAGEM]) {
      expect(etapa).toContain(`"${texto}"`);
    }
  });

  it("os botões que ela toca existem nas telas", () => {
    const opcoes = ler("src/screens/QueueStatus.tsx");
    const modal = ler("src/components/ChangeTurnModal.tsx");
    const ids = [...etapa.matchAll(/id: "((?:queue-options|more-option-|change-turn-)[a-z-]*)"/g)].map((m) => m[1]);
    expect([...new Set(ids)].sort()).toEqual([
      "change-turn-cancel", "change-turn-confirm", "change-turn-earlier",
      "more-option-change-turn", "more-option-ver-trocas", "queue-options",
    ]);
    expect(opcoes).toContain('testID="queue-options"');
    expect(opcoes).toContain('key: "change-turn"');
    expect(opcoes).toContain('key: "ver-trocas"');
    expect(modal).toContain('testID="change-turn-confirm"');
    expect(modal).toContain('testID="change-turn-cancel"');
    expect(modal).toContain('value: "earlier"');
  });

  it("o da frente entra antes; o pedido é da tela, e só o aceite é pela API", () => {
    expect(avulsa.indexOf("61.P3")).toBeLessThan(avulsa.indexOf("61.P4"));
    expect(etapa).not.toContain("fila_pela_api.js");
    expect(etapa.match(/EMAIL_CLIENTE: \$\{EMAIL_OUTRO\}/g)).toHaveLength(3);
    expect([...etapa.matchAll(/ACAO: "(\w+)"/g)].map((m) => m[1])).toEqual(["conferir", "conferir", "aceitar"]);
    expect(script).toContain('"/swap-offers/" + pedidos[0].id + "/accept"');
    expect(script).toContain("if (pedidos.length !== 1) throw");
  });

  it("no fim, tira os dois da fila e apaga as contas", () => {
    const fim = avulsa.slice(avulsa.indexOf("onFlowComplete:"), avulsa.indexOf("---"));
    expect(fim.match(/ACAO: "sair-da-ativa"/g)).toHaveLength(2);
    expect(fim).toContain("limpar.yaml");
  });
});
