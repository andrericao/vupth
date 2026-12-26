import fs from "fs";
import path from "path";
import { RECUSA_BOTAO, RECUSA_MENSAGEM, RECUSA_TITULO } from "@domain/queue/recusaDoPedido";

const ler = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

// aviso-de-recusa (DEC-294, 7): a etapa 58 confere o aviso com os textos que o app usa.
describe("Maestro 58 — troca recusada", () => {
  const etapa = ler(".maestro/etapas/58_troca_recusada.yaml");
  const avulsa = ler(".maestro/avulsas/58_troca_recusada.yaml");

  it("procura o título, a mensagem e o botão do app", () => {
    expect(etapa).toContain(`visible: "${RECUSA_TITULO}"`);
    expect(etapa).toContain(`text: "${RECUSA_BOTAO}"`);
    const inicio = /text: "(Seu pedido[^"]*)\.\*"/.exec(etapa)?.[1] ?? "vazio";
    expect(RECUSA_MENSAGEM.startsWith(inicio)).toBe(true);
  });

  it("o da frente entra antes, e quem recusa é ele", () => {
    expect(avulsa.indexOf("58.P3")).toBeLessThan(avulsa.indexOf("58.P4"));
    expect(etapa).toMatch(/ACAO: "pedir-troca"[\s\S]*?EMAIL_CLIENTE: \$\{EMAIL_CLIENTE\}/);
    expect(etapa).toMatch(/ACAO: "recusar-troca"[\s\S]*?EMAIL_CLIENTE: \$\{EMAIL_OUTRO\}/);
    expect(ler(".maestro/scripts/fila_pela_api.js")).toContain('"/swap-offers/" + OFERTA_ID + "/refuse"');
  });

  it("no fim, desfaz o pedido e tira os dois da fila", () => {
    const fim = avulsa.slice(avulsa.indexOf("onFlowComplete:"), avulsa.indexOf("---"));
    expect(fim).toContain('ACAO: "cancelar-oferta"');
    expect(fim.match(/ACAO: "sair-da-ativa"/g)).toHaveLength(2);
    expect(fim).toContain("limpar.yaml");
  });
});
