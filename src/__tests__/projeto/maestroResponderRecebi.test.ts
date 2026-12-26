import fs from "fs";
import path from "path";

// confirmar-ou-contestar-recebi (BAK-16, CLI-21): a etapa 59 confere a resposta do cliente ao "Recebi" com o que o app usa.
const ler = (f: string) => fs.readFileSync(path.join(process.cwd(), f), "utf8");

describe("Maestro 59 — responder ao Recebi", () => {
  const etapa = ler(".maestro/etapas/59_confirmar_ou_contestar_recebi.yaml");
  const avulsa = ler(".maestro/avulsas/59_confirmar_ou_contestar_recebi.yaml");
  const script = ler(".maestro/scripts/pagamento_pendente.js");
  const modal = ler("src/components/ModalDePagamento.tsx");

  it("cada id do pagamento que a etapa usa existe na tela", () => {
    const ids = new Set([...etapa.matchAll(/id: "(pix-[a-z-]+)"/g)].map((m) => m[1]));
    expect(ids.size).toBeGreaterThan(6);
    for (const id of ids) expect(modal).toContain(`testID="${id}"`);
  });

  it("procura as frases do app", () => {
    for (const inicio of ["O profissional marcou este pagamento como recebido.", "Você contestou"]) {
      expect(etapa).toContain(`"${inicio}.*"`);
      expect(modal).toContain(`"${inicio}`);
    }
  });

  it("o Recebi vem depois do Já paguei; contesta antes de confirmar", () => {
    expect(script).toContain('"/payment/confirm"');
    const ordem = ['label: "59.06', 'ACAO: "receber"', 'id: "pix-contestar-enviar"', 'id: "pix-confirmar-recebi"\n    label: "59.26'];
    const onde = ordem.map((t) => etapa.indexOf(t));
    expect(onde.every((i) => i > 0)).toBe(true);
    expect([...onde].sort((a, b) => a - b)).toEqual(onde);
  });

  it("a avulsa limpa o que criou", () => {
    expect(avulsa).toMatch(/onFlowComplete:[\s\S]*limpar\.yaml[\s\S]*---/);
  });
});
