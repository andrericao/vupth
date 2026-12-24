import fs from "fs";
import path from "path";

// alertas-do-codeql: sem o bloco permissions, o token do GitHub Actions vem com a permissao padrao do repositorio.
const PASTA = path.resolve(__dirname, "../../../.github/workflows");

describe("workflows: o token do GitHub com permissao declarada", () => {
  it.each(fs.readdirSync(PASTA).filter((f) => f.endsWith(".yml")))("%s declara permissions", (arquivo) => {
    expect(fs.readFileSync(path.join(PASTA, arquivo), "utf8")).toMatch(/^permissions:\n {2}\S/m);
  });

  it.each(["ci.yml", "noite.yml"])("%s so le", (arquivo) => {
    const texto = fs.readFileSync(path.join(PASTA, arquivo), "utf8");
    expect(texto).toContain("permissions:\n  contents: read\n");
    expect(texto).not.toMatch(/: write\b/);
  });
});
