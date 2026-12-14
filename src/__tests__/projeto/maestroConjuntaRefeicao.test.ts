import fs from "fs";
import path from "path";

// conjunta-refeicao (CLI-16 bateria-conjunta, DEC-11): o profissional inicia o almoço no Partner, o cliente entra na
// fila (API) e a loja no Client mostra a espera com o almoço contado — nunca "~Agora" (André, 17/09).
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 39 — conjunta da refeição", () => {
  const etapa = ler(".maestro/etapas/39_conjunta_refeicao.yaml");
  const avulsa = ler(".maestro/avulsas/39_conjunta_refeicao.yaml");
  const bateria = ler(".maestro/bateria.sh");

  it("a avulsa monta a loja com conta logada e roda a etapa 39", () => {
    expect(avulsa).toMatch(/ETAPA: "39"/);
    expect(avulsa).toMatch(/LOJA: "1"/);
    expect(avulsa).toMatch(/CONTA: "1"/);
    expect(avulsa).toMatch(/etapas\/39_conjunta_refeicao\.yaml/);
  });

  it("a bateria roda a 39 por padrão, como conjunta (abre o Partner)", () => {
    expect(bateria).toMatch(/ETAPAS_PADRAO="[^"]*\b36 39\b[^"]*"/);
    expect(bateria).toMatch(/CONJUNTAS="[^"]*\b39\b[^"]*"/);
  });

  it("usa os subfluxos do Partner que existem: cadastrar e iniciar a refeição", () => {
    for (const sub of ["prof_refeicao.yaml", "prof_iniciar_refeicao.yaml"]) {
      expect(etapa).toContain(`vupth-partner/.maestro/conjunta/${sub}`);
      const doPartner = path.join(ROOT, "..", "vupth-partner/.maestro/conjunta", sub);
      if (fs.existsSync(doPartner)) expect(fs.readFileSync(doPartner, "utf8")).toContain("appId: ${APP_ID}");
    }
  });

  it("inicia o almoço, o cliente entra, a loja mostra 1 na fila sem ~Agora e tira o print, nesta ordem", () => {
    const passos = [
      "prof_refeicao.yaml",
      "prof_iniciar_refeicao.yaml",
      "stopApp: false",
      'ACAO: "entrar"',
      'text: "1 na fila"',
      'text: "~Agora"',
      "39_espera_com_almoco",
    ];
    let ultimo = -1;
    for (const p of passos) {
      const i = etapa.indexOf(p, ultimo + 1);
      expect(i).toBeGreaterThan(ultimo);
      ultimo = i;
    }
    expect(etapa).toMatch(/assertNotVisible:\n\s*text: "~Agora"/);
  });
});
