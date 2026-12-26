import fs from "fs";
import path from "path";

// deixar-agindo (DEC-545/559): a 56 prova na tela do cliente o aviso do produto agindo, do começo à revisão.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

function emOrdem(texto: string, passos: string[]) {
  let ultimo = -1;
  for (const p of passos) {
    const i = texto.indexOf(p, ultimo + 1);
    expect({ passo: p, achou: i > ultimo }).toEqual({ passo: p, achou: true });
    ultimo = i;
  }
}

describe("Maestro 56 — o produto agindo", () => {
  const avulsa = ler(".maestro/avulsas/56_produto_agindo.yaml");
  const etapa = ler(".maestro/etapas/56_produto_agindo.yaml");
  const script = ler(".maestro/scripts/deixar_agindo.js");

  it("roda por padrão, sem o Partner", () => {
    const bateria = ler(".maestro/bateria.sh");
    expect(bateria).toMatch(/ETAPAS_PADRAO="[^"]*\b56\b[^"]*"/);
    expect(bateria).not.toMatch(/CONJUNTAS="[^"]*\b56\b/);
  });

  it("chave desligada pula; ligada, usa o serviço que age e finaliza no fim", () => {
    emOrdem(avulsa, ["limpar.yaml", 'ACAO: "preparar"', "PULADO-AGINDO: ", 'ACAO: "entrar"', "output.SERVICO_AGINDO", 'ACAO: "iniciar"', "etapas/56_produto_agindo.yaml", 'ACAO: "finalizar"']);
    // a chave é do André: só se lê
    expect(script).toContain('pedir("GET", "/features/me"');
    expect(script).not.toMatch(/"(POST|PUT|PATCH)", "\/(admin|features)/);
  });

  it("aplica, age, muda o tempo, chega a zero e revisa, nesta ordem", () => {
    emOrdem(etapa, ["Em atendimento!", "assertNotVisible", 'ACAO: "agir"', "O produto está agindo", "Faltam cerca de", 'ACAO: "mudar"', "notVisible", "O produto está agindo", 'ACAO: "revisar"', 'id: "em-atendimento-agindo"', "Em atendimento!"]);
  });

  it("os textos e o id existem no app", () => {
    const tela = ler("src/screens/QueueStatus.tsx");
    for (const t of ["O produto está agindo.", '"Em atendimento!"', 'testID="em-atendimento-agindo"']) expect(tela).toContain(t);
    expect(ler("src/domain/queue/agindo.ts")).toContain("'Falta' : 'Faltam'} cerca de");
  });
});
