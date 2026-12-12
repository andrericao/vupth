import { spawnSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";

// bloquear-push-na-main (DEC-284, André 01/12): o pre-push recusa qualquer destino refs/heads/main antes dos testes.
const ROOT = path.resolve(__dirname, "../../..");
const HOOK = path.join(ROOT, ".githooks/pre-push");
const Z = "0".repeat(40);
const A = "a".repeat(40);

// Uma cópia do hook com um node-certo.sh falso que para ali: passar da trava imprime PASSOU e sai 0,
// sem rodar lint, jest nem expo-doctor.
const PASTA = fs.mkdtempSync(path.join(os.tmpdir(), "pre-push-"));
fs.copyFileSync(HOOK, path.join(PASTA, "pre-push"));
fs.writeFileSync(path.join(PASTA, "node-certo.sh"), "echo PASSOU\nexit 0\n");

function rodar(entrada: string) {
  return spawnSync("sh", [path.join(PASTA, "pre-push"), "origin", "https://github.com/x/y.git"], {
    input: entrada,
    encoding: "utf8",
    timeout: 10000,
  });
}

describe("pre-push: a main só por PR do André (DEC-284)", () => {
  it("push para a main é recusado com a mensagem, antes do lint", () => {
    const r = rodar(`refs/heads/dev ${A} refs/heads/main ${Z}\n`);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("a main só recebe por PR do André");
    expect(r.stdout).not.toContain("PASSOU");
  });

  it("main em qualquer linha (push de várias refs) também recusa", () => {
    const r = rodar(`refs/heads/dev ${A} refs/heads/dev ${Z}\nrefs/heads/dev ${A} refs/heads/main ${Z}\n`);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("a main só recebe por PR do André");
  });

  it("apagar a main remota (sha local zero) também recusa", () => {
    const r = rodar(`(delete) ${Z} refs/heads/main ${A}\n`);
    expect(r.status).toBe(1);
  });

  it("push da dev ou de branch passa da trava (segue para o resto do hook)", () => {
    for (const destino of ["refs/heads/dev", "refs/heads/fix/qualquer", "refs/heads/main-nova"]) {
      const r = rodar(`refs/heads/x ${A} ${destino} ${Z}\n`);
      expect(r.stderr).not.toContain("a main só recebe por PR do André");
      expect(r.stdout).toContain("PASSOU");
      expect(r.status).toBe(0);
    }
  });

  it("a trava vem antes do node-certo e dos testes, e o hook não ensina o --no-verify", () => {
    const hook = fs.readFileSync(HOOK, "utf8");
    expect(hook.indexOf("refs/heads/main")).toBeLessThan(hook.indexOf("node-certo.sh\""));
    expect(hook).not.toMatch(/git push --no-verify/);
  });
});
