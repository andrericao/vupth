import fs from "fs";
import path from "path";

// fluxo-pr-por-item (DEC-276, André 01/12): cada item chega a dev por PR com merge por squash.
// CI completo no PR para a dev; no push da dev só o OTA (o que o PR não faz); na main o verify roda de novo.
const ROOT = path.resolve(__dirname, "../../..");
const ci = fs.readFileSync(path.join(ROOT, ".github/workflows/ci.yml"), "utf8");
// teste-igual-ao-github (DEC-286): o verify chama o mesmo script do pre-push; o lint, o typecheck e o jest moram nele.
const testesCi = fs.readFileSync(path.join(ROOT, "tools/testes-ci.sh"), "utf8");
const job = (nome: string) => {
  const inicio = ci.indexOf(`\n  ${nome}:\n`);
  const fim = ci.slice(inicio + 1).search(/\n  [a-z][a-z-]*:\n/);
  return fim < 0 ? ci.slice(inicio) : ci.slice(inicio, inicio + 1 + fim);
};

describe("CI do fluxo de PR por item (DEC-276)", () => {
  it("roda no PR para a dev e no push da dev e da main", () => {
    expect(ci).toMatch(/pull_request:\n\s+branches: \[dev, main\]/);
    expect(ci).toMatch(/push:\n\s+branches: \[dev, main\]/);
  });

  it("o verify roda no PR (menos o PR dev -> main) e no push da main, e não no push da dev", () => {
    const verify = job("verify");
    expect(verify).toMatch(/github\.event_name == 'pull_request' && github\.head_ref != 'dev'/);
    expect(verify).toMatch(/github\.event_name == 'push' && github\.ref == 'refs\/heads\/main'/);
    expect(verify).not.toMatch(/github\.event_name == 'push' \|\|/);
    expect(verify).toMatch(/sh tools\/testes-ci\.sh/);
    expect(testesCi).toMatch(/npx eslint \. --max-warnings 0/);
    expect(testesCi).toMatch(/npx tsc --noEmit/);
    expect(testesCi).toMatch(/npx jest --ci/);
  });

  it("o OTA só sai no push: na dev com o verify pulado, na main só com o verify verde", () => {
    const ota = job("ota");
    expect(ota).toMatch(/needs: verify/);
    expect(ota).toMatch(/always\(\) && github\.event_name == 'push'/);
    expect(ota).toMatch(/needs\.verify\.result == 'success'/);
    expect(ota).toMatch(/github\.ref == 'refs\/heads\/dev' && needs\.verify\.result == 'skipped'/);
  });
});
