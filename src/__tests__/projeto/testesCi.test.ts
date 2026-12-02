import fs from "fs";
import path from "path";

// teste-igual-ao-github (DEC-286, André 01/12): PC e GitHub rodam os mesmos testes, pelo mesmo script.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (arquivo: string) => fs.readFileSync(path.join(ROOT, arquivo), "utf8");
const script = ler("tools/testes-ci.sh");

describe("tools/testes-ci.sh: um script para o PC e o GitHub (DEC-286)", () => {
  it("roda os quatro passos, na ordem, e para no primeiro erro", () => {
    expect(script).toMatch(/^set -e$/m);
    const passos = ["npx eslint . --max-warnings 0", "npx tsc --noEmit", "npx jest --ci --coverage", "npx expo-doctor"];
    const posicoes = passos.map((p) => script.indexOf(p));
    posicoes.forEach((p) => expect(p).toBeGreaterThan(-1));
    expect([...posicoes].sort((a, b) => a - b)).toEqual(posicoes);
  });

  it("em UTC e sem ler o .env do PC", () => {
    expect(script).toMatch(/^export TZ=UTC$/m);
    expect(script).toMatch(/^export EXPO_NO_DOTENV=1$/m);
    expect(script).toMatch(/^unset EXPO_PUBLIC_API_ENV EXPO_PUBLIC_API_LOCAL_IP$/m);
  });

  it("o pre-push chama o script (depois do Node certo) e não repete os passos", () => {
    const hook = ler(".githooks/pre-push");
    expect(hook).toMatch(/^sh tools\/testes-ci\.sh$/m);
    expect(hook.indexOf("node-certo.sh")).toBeLessThan(hook.indexOf("sh tools/testes-ci.sh"));
    expect(hook).not.toMatch(/npx eslint|npm run --silent lint|npm test|expo-doctor$/m);
  });

  it("o verify do GitHub chama o mesmo script e não repete os passos", () => {
    const ci = ler(".github/workflows/ci.yml");
    expect(ci).toMatch(/run: sh tools\/testes-ci\.sh/);
    expect(ci).not.toMatch(/run: npx eslint|run: npx tsc|run: npm test/);
  });

  it("o script é executável", () => {
    expect(fs.statSync(path.join(ROOT, "tools/testes-ci.sh")).mode & 0o111).not.toBe(0);
  });
});
