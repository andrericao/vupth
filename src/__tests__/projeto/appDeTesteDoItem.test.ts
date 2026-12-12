import { spawnSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";

// app-de-teste (piloto, 11/12): o canal "teste" recebe so a branch de um item, com a origin/dev dentro.
const RAIZ = path.resolve(__dirname, "../../..");
const SCRIPT = path.join(RAIZ, "tools/ota-teste.sh");
const ambiente = Object.fromEntries(
  Object.entries(process.env).filter(([nome]) => !nome.startsWith("GIT_")),
) as NodeJS.ProcessEnv;

function git(cwd: string, ...args: string[]) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8", env: ambiente });
  if (r.status !== 0) throw new Error(r.stderr);
}

function montar() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "ota-teste-"));
  const origem = path.join(base, "origem.git");
  const repo = path.join(base, "repo");
  git(base, "init", "-q", "--bare", "-b", "dev", origem);
  git(base, "clone", "-q", origem, repo);
  git(repo, "config", "user.email", "t@t");
  git(repo, "config", "user.name", "t");
  git(repo, "switch", "-q", "-c", "dev");
  git(repo, "commit", "-q", "--allow-empty", "-m", "feat: primeiro");
  git(repo, "push", "-q", "-u", "origin", "dev");
  const chamadas = path.join(base, "chamadas.txt");
  const eas = path.join(base, "eas");
  fs.writeFileSync(eas, `#!/bin/sh\necho "$EXPO_PUBLIC_API_ENV $*" >> "${chamadas}"\n`, { mode: 0o755 });
  const rodar = (guarda = "true") =>
    spawnSync("bash", [SCRIPT], {
      cwd: repo,
      encoding: "utf8",
      env: { ...ambiente, VUPTH_EAS: eas, VUPTH_GUARDA: guarda },
    });
  const lidas = () => (fs.existsSync(chamadas) ? fs.readFileSync(chamadas, "utf8") : "");
  return { repo, rodar, lidas };
}

describe("tools/ota-teste.sh", () => {
  it("publica a branch do item no canal teste, com a API de staging", () => {
    const { repo, rodar, lidas } = montar();
    git(repo, "switch", "-q", "-c", "feat/item");
    expect(rodar().status).toBe(0);
    expect(lidas()).toContain("staging update --branch teste --platform android");
  });

  it("recusa a dev, branch sem a dev dentro e mudança nativa", () => {
    const { repo, rodar, lidas } = montar();
    expect(rodar().status).toBe(1);
    git(repo, "switch", "-q", "-c", "feat/velha");
    git(repo, "switch", "-q", "dev");
    git(repo, "commit", "-q", "--allow-empty", "-m", "feat: novo na dev");
    git(repo, "push", "-q");
    git(repo, "switch", "-q", "feat/velha");
    expect(rodar().stderr).toContain("não está contida");
    git(repo, "merge", "-q", "origin/dev");
    expect(rodar("false").stderr).toContain("guarda do OTA");
    expect(lidas()).toBe("");
  });
});
