import { execFileSync } from "child_process";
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
    expect(hook).toMatch(/^sh tools\/testes-ci\.sh --afetado$/m);
    expect(hook.indexOf("node-certo.sh")).toBeLessThan(hook.indexOf("sh tools/testes-ci.sh"));
    expect(hook).not.toMatch(/npx eslint|npm run --silent lint|npm test|expo-doctor$/m);
  });

  it("o verify do GitHub chama o mesmo script e não repete os passos", () => {
    const ci = ler(".github/workflows/ci.yml");
    expect(ci).toMatch(/run: sh tools\/testes-ci\.sh \$MODO/);
    expect(ci).not.toMatch(/run: npx eslint|run: npx tsc|run: npm test/);
  });

  // testes-da-noite (DEC-293, André 02/12): PR e pre-push só o afetado; a noite e a dev -> main, tudo com a cobertura.
  it("dois modos: --tudo com a cobertura; --afetado com o jest do que mudou, sem a cobertura", () => {
    expect(script).toMatch(/--afetado\) MODO=afetado/);
    expect(script).toMatch(/npx jest --ci --changedSince="\$BASE" --passWithNoTests/);
    expect(script).toMatch(/TESTES_BASE:-origin\/dev/);
    const afetado = script.slice(script.indexOf("--changedSince"), script.indexOf("--changedSince") + 80);
    expect(afetado).not.toMatch(/--coverage/);
  });

  // projeto-sempre-no-afetado (DEC-532, André 25/12): estes testes leem arquivos e o --changedSince nao os chama.
  it("o --afetado roda sempre também src/__tests__/projeto, e a falha de qualquer um dos dois reprova", () => {
    const afetado = script.slice(script.indexOf("--changedSince=\"$BASE\""));
    expect(afetado).toMatch(/2>&1 &&\n\s*\$TRAVA npx jest --ci src\/__tests__\/projeto \$LEEM "\$@" 2>&1; echo \$\? > "\$CODIGO"/);
  });

  // testes-que-leem-o-codigo (26/12): os de fora de projeto/ que leem arquivos com o fs tinham a mesma brecha.
  it("e os testes de fora de projeto/ que leem arquivos, achados pelo próprio script", () => {
    const comando = /^\s*LEEM=\$\((.*)\)$/m.exec(script)?.[1] ?? "false";
    const achados = execFileSync("sh", ["-c", comando], { cwd: ROOT, encoding: "utf8" }).trim().split("\n");
    const pasta = path.join(ROOT, "src/__tests__");
    const esperados = (fs.readdirSync(pasta, { recursive: true }) as string[])
      .filter((f) => /\.test\.tsx?$/.test(f) && !f.startsWith("projeto/"))
      .filter((f) => /read(File|dir)Sync/.test(fs.readFileSync(path.join(pasta, f), "utf8")))
      .map((f) => `src/__tests__/${f}`);
    expect(esperados).toContain("src/__tests__/screens/scrollable.test.ts");
    expect([...achados].sort()).toEqual(esperados.sort());
  });

  it("o --afetado volta para o --tudo quando muda o que o grafo de imports não pega", () => {
    const linha = script.split("\n").find((l) => l.includes("grep -qE '^(package")) ?? "";
    for (const arquivo of ["package(-lock)?", "babel\\.config", "tsconfig", "jest", "__mocks__", "testes-ci", "com-trava-do-pc"]) {
      expect(linha).toContain(arquivo);
    }
    expect(script).toMatch(/Sem a base \$BASE: roda tudo/);
  });

  it("o CI: PR para a dev só o afetado, com a história para achar a base; o resto, tudo", () => {
    const ci = ler(".github/workflows/ci.yml");
    expect(ci).toMatch(/github\.event_name == 'pull_request' && github\.base_ref == 'dev'\) && '--afetado' \|\| '--tudo'/);
    expect(ci).toMatch(/fetch-depth: 0/);
  });

  it("a noite: às 03h de Brasília, na dev, com o --tudo, e pula a sha que já passou", () => {
    const noite = ler(".github/workflows/noite.yml");
    expect(noite).toMatch(/cron: '0 6 \* \* \*'/);
    expect(noite).toMatch(/workflow_dispatch:/);
    expect(noite).toMatch(/ref: dev/);
    expect(noite).toMatch(/run: sh tools\/testes-ci\.sh --tudo/);
    expect(noite).toMatch(/noite-verde-\$\{\{ steps\.dev\.outputs\.sha \}\}/);
    expect(noite).not.toMatch(/\$\{\{ github\.sha/);
  });

  it("o script é executável", () => {
    expect(fs.statSync(path.join(ROOT, "tools/testes-ci.sh")).mode & 0o111).not.toBe(0);
  });
});
