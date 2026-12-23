import fs from "fs";
import path from "path";

const ler = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

// folga-sem-solicitacao (DEC-461): a etapa 51 trava que o dia de folga some do seletor, sem "Solicitar agendamento".
describe("Maestro 51 — folga sem solicitação", () => {
  const etapa = ler(".maestro/etapas/51_folga_sem_solicitacao.yaml");
  const avulsa = ler(".maestro/avulsas/51_folga_sem_solicitacao.yaml");

  it("a avulsa pede a folga ao preparo e passa os dois dias à etapa", () => {
    expect(avulsa).toMatch(/ETAPA: "51"/);
    expect(avulsa).toMatch(/FOLGA: "1"/);
    expect(avulsa).toContain("DIA_FOLGA: ${output.DIA_FOLGA}");
    expect(ler(".maestro/apoio/preparo.yaml")).toMatch(/FOLGA: "\$\{typeof FOLGA/);
  });

  it("confere o dia aberto, a ausência da folga e tira o print", () => {
    expect(etapa).toMatch(/assertVisible:\n\s+text: "Dia \$\{DIA_ABERTO\}"/);
    expect(etapa).toMatch(/assertNotVisible:\n\s+text: "Dia \$\{DIA_FOLGA\}"/);
    expect(etapa).toMatch(/assertNotVisible:\n\s+text: "Solicitar agendamento"/);
    expect(etapa).toContain('NOME: "51_folga_some_do_seletor"');
  });
});
