import { spawnSync } from "child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

// testar-com-fonte-ampliada (DEC-568): a fonte do celular do André so muda durante a bateria, e volta sempre.
const MAESTRO = join(__dirname, "../../../.maestro");
const ler = (f: string) => readFileSync(join(MAESTRO, f), "utf8");

/** Um celular de mentira: o adb guarda a fonte num arquivo; "solto" e o cabo fora. */
function celular(fonte: string, serial = "") {
  const pasta = mkdtempSync(join(tmpdir(), "fonte-"));
  const valor = join(pasta, "valor");
  const guardado = join(pasta, "vupth-fonte-antes-SERIAL1");
  const solto = join(pasta, "solto");
  mkdirSync(join(pasta, "bin"));
  writeFileSync(valor, fonte);
  const adb = join(pasta, "bin/adb");
  writeFileSync(
    adb,
    `#!/bin/bash
[ -e "${solto}" ] && exit 1
[ "$1" = get-serialno ] && echo SERIAL1 && exit
case "$3" in
  get) cat "${valor}" ;;
  put) printf %s "$6" > "${valor}" ;;
  delete) printf null > "${valor}" ;;
esac
`,
  );
  chmodSync(adb, 0o755);
  return {
    valor: () => readFileSync(valor, "utf8"),
    guardado: () => (existsSync(guardado) ? readFileSync(guardado, "utf8").trim() : null),
    soltarCabo: () => writeFileSync(solto, ""),
    rodar: (...args: string[]) =>
      spawnSync("bash", [join(MAESTRO, "fonte.sh"), ...args], {
        encoding: "utf8",
        env: { ...process.env, PATH: `${join(pasta, "bin")}:${process.env.PATH}`, VUPTH_FONTE_PASTA: pasta, ANDROID_SERIAL: serial },
      }).status,
  };
}

describe("bateria Maestro com a fonte ampliada", () => {
  it("amplia, guarda o valor de antes e o devolve", () => {
    const c = celular("0.85");
    expect(c.rodar("aplicar", "1.3")).toBe(0);
    expect([c.valor(), c.guardado()]).toEqual(["1.3", "0.85"]);
    expect(c.rodar("devolver")).toBe(0);
    expect([c.valor(), c.guardado()]).toEqual(["0.85", null]);
  });

  it("depois de uma rodada que morreu no meio, o valor de antes continua o do dono", () => {
    const c = celular("0.85");
    c.rodar("aplicar", "1.3");
    expect(c.rodar("aplicar", "1.5")).toBe(0);
    expect([c.valor(), c.guardado()]).toEqual(["1.5", "0.85"]);
  });

  it("com ou sem --device, o arquivo e o mesmo: o do serial (o Partner usa esse nome)", () => {
    for (const serial of ["", "SERIAL1"]) {
      const c = celular("0.85", serial);
      c.rodar("aplicar", "1.3");
      expect(c.guardado()).toBe("0.85");
    }
  });

  it("celular sem valor volta a ficar sem valor", () => {
    const c = celular("null");
    c.rodar("aplicar", "1.3");
    expect(c.rodar("devolver")).toBe(0);
    expect(c.valor()).toBe("null");
  });

  it("com o cabo fora, avisa e nao esquece o valor", () => {
    const c = celular("0.85");
    c.rodar("aplicar", "1.3");
    c.soltarCabo();
    expect(c.rodar("devolver")).toBe(1);
    expect(c.guardado()).toBe("0.85");
  });

  it("escala invalida ou leitura falha: nada muda", () => {
    const c = celular("0.85");
    expect(c.rodar("aplicar", "9")).toBe(2);
    expect([c.valor(), c.guardado()]).toEqual(["0.85", null]);
    c.soltarCabo();
    expect(c.rodar("aplicar", "1.3")).toBe(1);
    expect(c.guardado()).toBeNull();
  });

  it("a bateria so amplia depois do trap que restaura, e o verde ampliado nao vale pela rodada normal", () => {
    const bateria = ler("bateria.sh");
    const trap = bateria.indexOf("trap 'bash \"$DIR/restaurar.sh\"");
    expect(trap).toBeGreaterThan(-1);
    expect(bateria.indexOf("fonte.sh\" aplicar")).toBeGreaterThan(trap);
    expect(bateria).toContain('aprovar() { [ -z "$VUPTH_FONTE" ] || return 0;');
    expect(ler("restaurar.sh")).toContain('fonte.sh" devolver');
  });
});
