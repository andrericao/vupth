import { spawnSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";

// jest-na-trava-do-pc (DEC-480): o jest esperava a trava do celular segurando a do PC, e a fila parava.
const ROOT = path.resolve(__dirname, "../../..");
const SCRIPT = path.join(ROOT, "tools/com-trava-do-pc.sh");
const temFlock = process.platform === "linux" && spawnSync("flock", ["--version"]).status === 0;
const seFlock = temFlock ? it : it.skip;

describe("tools/com-trava-do-pc.sh", () => {
  let pasta: string;
  let trava: string;
  beforeEach(() => {
    pasta = fs.mkdtempSync(path.join(os.tmpdir(), "trava-"));
    trava = path.join(pasta, "pc.lock");
  });
  afterEach(() => fs.rmSync(pasta, { recursive: true, force: true }));

  function rodar(args: string[], extra: Record<string, string> = {}) {
    const env = { ...process.env, VUPTH_TRAVA_PC: trava, ...extra } as NodeJS.ProcessEnv;
    for (const nome of ["CI", "VUPTH_TRAVA"]) if (!(nome in extra)) delete env[nome];
    return spawnSync(args[0], args.slice(1), { env, encoding: "utf8", timeout: 4000 });
  }
  // 0 = a trava estava livre; 1 = alguém a segura.
  const conferir = ["sh", "-c", `flock -n "$VUPTH_TRAVA_PC" true; echo "ocupada=$?"`];

  seFlock("fora da trava: roda o comando segurando a trava do PC", () => {
    expect(rodar(["sh", SCRIPT, ...conferir]).stdout).toBe("ocupada=1\n");
  });

  seFlock("já dentro da trava, também com processos no meio: não espera por si mesmo", () => {
    const r = rodar(["flock", trava, "sh", "-c", `sh -c 'sh "${SCRIPT}" echo rodou; true'; true`]);
    expect(r.error).toBeUndefined();
    expect(r.stdout).toBe("rodou\n");
  });

  seFlock("no GitHub e dentro da bateria: roda direto, sem travar", () => {
    expect(rodar(["sh", SCRIPT, ...conferir], { CI: "true" }).stdout).toBe("ocupada=0\n");
    expect(rodar(["sh", SCRIPT, ...conferir], { VUPTH_TRAVA: "1" }).stdout).toBe("ocupada=0\n");
  });

  it("devolve o código de saída do comando", () => {
    expect(rodar(["sh", SCRIPT, "sh", "-c", "exit 7"], { CI: "true" }).status).toBe(7);
  });

  it("o jest usa só a trava do PC, nunca a do celular", () => {
    const script = fs.readFileSync(path.join(ROOT, "tools/testes-ci.sh"), "utf8");
    expect(script).toMatch(/^TRAVA="sh tools\/com-trava-do-pc\.sh"$/m);
    expect(script.match(/\$TRAVA npx jest/g)).toHaveLength(2);
    expect(script).not.toMatch(/vupth-maestro\.lock/);
  });
});
