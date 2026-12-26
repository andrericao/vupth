import fs from "fs";
import path from "path";

const ler = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

// agenda-so-no-expediente (CLI-18) e horario-marcado-pelo-profissional (DEC-299): a etapa 57 trava o que a lista mostra.
describe("Maestro 57 — agenda no expediente", () => {
  const etapa = ler(".maestro/etapas/57_agenda_no_expediente.yaml");
  const avulsa = ler(".maestro/avulsas/57_agenda_no_expediente.yaml");
  const loja = ler(".maestro/scripts/loja_aberta.js");
  const marcacao = ler(".maestro/scripts/marcacao_do_profissional.js");

  it("o profissional atende menos horas do que a loja abre, e o preparo passa o expediente", () => {
    expect(avulsa).toMatch(/ETAPA: "57"/);
    expect(avulsa).toMatch(/EXPEDIENTE: "10:00-13:00"/);
    expect(ler(".maestro/apoio/preparo.yaml")).toMatch(/EXPEDIENTE: "\$\{typeof EXPEDIENTE/);
    expect(loja).toMatch(/opening_time: "00:00", closing_time: "23:59"/);
    expect(loja).toContain("opens: faixa[0], closes: faixa[1]");
  });

  it("confere o começo, o buraco do cliente marcado e o fim da lista", () => {
    expect(etapa).toMatch(/visible:\n\s+id: "horario-10:00"/);
    expect(etapa).toMatch(/assertNotVisible:\n\s+id: "horario-0\[0-9\]:\.\*"/);
    expect(etapa).toMatch(/assertNotVisible:\n\s+id: "horario-11:00"/);
    expect(etapa).toMatch(/assertVisible:\n\s+id: "horario-11:30"/);
    expect(etapa).toMatch(/assertNotVisible:\n\s+id: "horario-1\[3-9\]:\.\*"/);
    // O 12:30 é conferido de novo DEPOIS do arrasto: sem isso, um 13:00 fora da tela passaria.
    expect(etapa.lastIndexOf('assertVisible:\n    id: "horario-12:30"')).toBeGreaterThan(etapa.indexOf("- swipe:"));
  });

  it("a marcação do profissional sai no fim, antes das contas, e não derruba a etapa", () => {
    const fim = avulsa.slice(avulsa.indexOf("onFlowComplete:"), avulsa.indexOf("---"));
    expect(fim.indexOf("ACAO: desmarcar")).toBeGreaterThan(-1);
    expect(fim.indexOf("ACAO: desmarcar")).toBeLessThan(fim.indexOf("limpar.yaml"));
    expect(marcacao).toMatch(/catch \(e\) \{ console\.log\("marcacao do profissional: ficou/);
  });
});
