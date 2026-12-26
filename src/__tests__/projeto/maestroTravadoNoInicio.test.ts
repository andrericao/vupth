import { spawnSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";

// maestro-travado-no-inicio (26/12): o Maestro mudo no inicio segurava o celular ate o prazo da etapa (25 min).
const bateria = fs.readFileSync(path.join(process.cwd(), ".maestro/bateria.sh"), "utf8");
const funcoes = bateria.slice(bateria.indexOf('INICIO_MAX="${INICIO_MAX'), bateria.indexOf("# fumaca-em-duas-chamadas"));

// Um "maestro" falso: mudo (so dorme) ou bom (escreve o primeiro passo e termina com SAI).
const FALSO = `#!/bin/bash
while [ "$1" != "--debug-output" ]; do shift; done
echo x >> "$RODADA_FALSA/vezes"
n=$(wc -l < "$RODADA_FALSA/vezes")
if [ "$MODO" = mudo ] || { [ "$MODO" = mudo-uma-vez ] && [ "$n" = 1 ]; }; then sleep 60; fi
echo "Define variables COMPLETED" > "$2/maestro.log"
[ "$MODO" = demorado ] && sleep 4
exit "\${SAI:-0}"
`;

function rodar(modo: string, sai = "0") {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "travado-"));
  fs.writeFileSync(path.join(pasta, "maestro"), FALSO, { mode: 0o755 });
  const script = `
RODADA="${pasta}"; DIR="${pasta}"; ETAPA_PRAZO=50; ATUALIZACAO_PRAZO=50; MAESTRO_APARELHO=()
adb() { :; }
${funcoes}
rodar 05_teste fluxo.yaml; echo "volta=$?"`;
  const inicio = Date.now();
  const r = spawnSync("bash", ["-c", script], {
    encoding: "utf8",
    timeout: 45000,
    env: { ...process.env, PATH: `${pasta}:${process.env.PATH}`, RODADA_FALSA: pasta, MODO: modo, SAI: sai, INICIO_MAX: "2" },
  });
  const relatorio = path.join(pasta, "relatorio.txt");
  return {
    volta: /volta=(\d+)/.exec(r.stdout)?.[1],
    vezes: fs.readFileSync(path.join(pasta, "vezes"), "utf8").trim().split("\n").length,
    relatorio: fs.existsSync(relatorio) ? fs.readFileSync(relatorio, "utf8") : "",
    segundos: (Date.now() - inicio) / 1000,
  };
}

describe("Maestro mudo antes do primeiro passo", () => {
  it("mudo uma vez: encerra, repete e passa, e o relatório diz", () => {
    const r = rodar("mudo-uma-vez");
    expect(r).toMatchObject({ volta: "0", vezes: 2 });
    expect(r.relatorio).toContain("ficou mudo no início (2s): repetida uma vez");
    expect(r.segundos).toBeLessThan(40);
  }, 60000);

  it("mudo duas vezes: devolve 125, sem uma terceira vez", () => {
    expect(rodar("mudo")).toMatchObject({ volta: "125", vezes: 2 });
  }, 60000);

  it("a etapa que começou não é encerrada nem repetida, passe ou falhe", () => {
    expect(rodar("demorado")).toMatchObject({ volta: "0", vezes: 1, relatorio: "" });
    expect(rodar("demorado", "1")).toMatchObject({ volta: "1", vezes: 1, relatorio: "" });
  }, 60000);

  it("o relatório diz que não é o app, na 00 e nas etapas", () => {
    expect(bateria).toMatch(/MUDO=".*não é o app/);
    expect(bateria.match(/-eq 125 \][^\n]*\$MUDO/g)).toHaveLength(2);
  });
});
