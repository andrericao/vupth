import { execFileSync } from "child_process";
import { readFileSync } from "fs";
import path from "path";

// log-do-maestro-so-no-pc (DEC-383): os prints e o registro do aparelho mostram o celular de quem testa.
const ROOT = path.resolve(__dirname, "../../..");
const git = (...args: string[]) => execFileSync("git", args, { cwd: ROOT, encoding: "utf-8" });

describe("logs da bateria só no PC", () => {
  it("a pasta .maestro/logs/ está no .gitignore", () => {
    expect(readFileSync(path.join(ROOT, ".gitignore"), "utf-8").split("\n")).toContain(".maestro/logs/");
  });

  it("nenhum log está rastreado", () => {
    expect(git("ls-files", ".maestro/logs").trim()).toBe("");
  });

  it("a bateria não commita nem dá push", () => {
    expect(readFileSync(path.join(ROOT, ".maestro/bateria.sh"), "utf-8")).not.toMatch(/^\s*(if |elif )?git (add|commit|push)/m);
  });
});
