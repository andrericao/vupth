import fs from "fs";
import path from "path";

// conferencia-por-print, lote 5 (DEC-333): o que ainda era teste manual do Client ganha etapa e print.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

const PRINTS: [string, string, string][] = [
  [".maestro/etapas/04_fim_de_fila_hibrido.yaml", "04_so_agendar", "fluxo-sem-tela-duplicada"],
  [".maestro/etapas/04_fim_de_fila_hibrido.yaml", "04_so_entrar_na_fila", "fluxo-sem-tela-duplicada"],
  [".maestro/etapas/45_saida_sem_multa.yaml", "45_saida_sem_multa", "saida-sem-multa-no-primeiro"],
];

describe("conferência por print, lote 5", () => {
  it.each(PRINTS)("%s tira o print %s do item %s", (arquivo, nome, item) => {
    const etapa = ler(arquivo);
    expect(etapa).toContain(`NOME: "${nome}"`);
    expect(etapa).toMatch(new RegExp(`O_QUE: ".*\\(${item}\\)\\."`));
  });

  it("a 45 usa conta nova, sem atendimento concluído, e confere que a caixa não fala de multa (DEC-104)", () => {
    const avulsa = ler(".maestro/avulsas/45_saida_sem_multa.yaml");
    expect(avulsa).toContain('ACAO: "entrar"');
    expect(avulsa).not.toContain('ACAO: "concluir"');
    const etapa = ler(".maestro/etapas/45_saida_sem_multa.yaml");
    expect(etapa.indexOf('text: ".*multa.*"')).toBeGreaterThan(etapa.indexOf("45.09"));
    expect(etapa.indexOf('text: ".*multa.*"')).toBeLessThan(etapa.indexOf("dialogo-botao-destrutivo"));
  });

  it("a 45 roda na bateria completa", () => {
    expect(ler(".maestro/bateria.sh")).toMatch(/ETAPAS_PADRAO="[^"]*\b45\b/);
  });
});
