import fs from "fs";
import path from "path";

// testes-manuais-do-client (DEC-533), lote 1: o que a etapa 15 procura na Privacidade é o texto que o app mostra.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 15 — os textos da Privacidade", () => {
  const etapa = ler(".maestro/etapas/15_dados_e_termos.yaml");

  it.each([
    ["o texto aleatório e a foto apagada", ".*texto aleatório, parecido com um código.*A foto é apagada.*"],
    ["o prazo de resposta", ".*respondemos em até 15 dias.*"],
    ["o que o estabelecimento vê", ".*vê seu nome, a sua foto.*Ele não vê o seu e-mail, telefone, endereço.*"],
  ])("%s", (_nome, texto) => {
    expect(etapa).toContain(`text: "${texto}"`);
    // Na mesma linha do código: o Maestro lê cada parágrafo como um elemento só.
    expect(ler("src/screens/Terms.tsx").split("\n").some((linha) => new RegExp(texto).test(linha))).toBe(true);
  });
});
