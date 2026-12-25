import { execFileSync } from "child_process";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

// Em 25/12 a etapa 41 pulou a tela dos termos e saiu verde: a bateria so conhecia o PULADO-CAMPANHA.
// Etapa que pula nao prova nada, entao o relatorio tem de dizer isso.

const MAESTRO = join(__dirname, "../../../.maestro");
const bateria = readFileSync(join(MAESTRO, "bateria.sh"), "utf8");

/** Roda a funcao de verdade, tirada do bateria.sh, sobre um console como o que o Maestro escreve. */
function motivo(console: string, campanha = ""): string {
  const funcoes = ["limpar_marcador", "motivo_do_pulo"].map((nome) => {
    const inicio = bateria.indexOf(`\n${nome}() {`);
    expect(inicio).toBeGreaterThan(-1);
    return bateria.slice(inicio, bateria.indexOf("\n}\n", inicio) + 3);
  });
  const arquivo = join(mkdtempSync(join(tmpdir(), "pulada-")), "console.txt");
  writeFileSync(arquivo, console);
  return execFileSync("bash", ["-c", `${funcoes.join("")}\nmotivo_do_pulo "$1" "$2"`, "bash", arquivo, campanha], {
    encoding: "utf8",
  }).trim();
}

describe("bateria Maestro: etapa que pula nao sai verde", () => {
  it("a 41 sem termos novos e a 32 sem a rota sao puladas", () => {
    expect(motivo("  Run ${console.log('PULADO-TERMOS: ' + output.TERMOS_MOTIVO)}... COMPLETED\n")).toMatch(/pulou o teste/);
    expect(motivo("  Run ${console.log('PULADO-MULTA: a rota /test/penalties não está no ar')}... COMPLETED\n")).toBe(
      "a rota /test/penalties não está no ar",
    );
  });

  it("a campanha continua com o nome dela no motivo", () => {
    expect(
      motivo("  Run ${console.log('PULADO-CAMPANHA: não há campanha ativa com o nome ' + NOME_CAMPANHA)}... COMPLETED\n", "Teste do Maestro"),
    ).toBe("não há campanha ativa com o nome Teste do Maestro");
  });

  it("etapa que rodou inteira nao tem motivo", () => {
    expect(motivo("41.02 · sem a rota ou sem termos novos: pula... SKIPPED\n41.09 · toca em Li... COMPLETED\n")).toBe("");
  });

  it("o relatorio usa o motivo antes de dar o verde", () => {
    const pulo = bateria.indexOf("PULO=$(motivo_do_pulo");
    expect(pulo).toBeGreaterThan(-1);
    expect(bateria.indexOf("echo \"✅ $arquivo ($DURA)\"")).toBeGreaterThan(pulo);
  });

  it("todo marcador das etapas tem o formato que a bateria le", () => {
    const marcadores = ["etapas", "avulsas"].flatMap((pasta) =>
      readdirSync(join(MAESTRO, pasta))
        .filter((f) => f.endsWith(".yaml"))
        .flatMap((f) => readFileSync(join(MAESTRO, pasta, f), "utf8").match(/console\.log\('PULADO[^\n]*/g) ?? []),
    );
    expect(marcadores.length).toBeGreaterThan(2);
    for (const m of marcadores) expect(m).toMatch(/PULADO-[A-Z]+: /);
  });
});
