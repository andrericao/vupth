import { spawnSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";

// script-app-de-teste (DEC-285, André 01/12): gera e instala o app de teste só da dev limpa e atualizada,
// depois do "sim"; instala só com exatamente um aparelho no adb. Aqui o eas e o adb são scripts falsos.
const SCRIPT = path.resolve(__dirname, "../../../tools/app-de-teste.sh");

// Dentro do pre-push o git exporta GIT_DIR, GIT_INDEX_FILE e outros: sem limpar, os comandos daqui iriam
// para o repositório de verdade, e não para a pasta temporária.
const ambiente = Object.fromEntries(
  Object.entries(process.env).filter(([nome]) => !nome.startsWith("GIT_")),
) as NodeJS.ProcessEnv;

function git(cwd: string, ...args: string[]) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8", env: ambiente });
  if (r.status !== 0) throw new Error(r.stderr);
  return r.stdout.trim();
}

function montar({ aparelhos = 1, buildFalha = false } = {}) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "app-de-teste-"));
  const origem = path.join(base, "origem.git");
  const repo = path.join(base, "repo");
  git(base, "init", "-q", "--bare", "-b", "dev", origem);
  git(base, "clone", "-q", origem, repo);
  git(repo, "config", "user.email", "t@t");
  git(repo, "config", "user.name", "t");
  git(repo, "switch", "-q", "-c", "dev");
  fs.writeFileSync(path.join(repo, "a.txt"), "a");
  git(repo, "add", ".");
  git(repo, "commit", "-q", "-m", "feat: primeiro");
  git(repo, "push", "-q", "-u", "origin", "dev");

  const apk = path.join(base, "app.apk");
  fs.writeFileSync(apk, "apk");
  const chamadas = path.join(base, "chamadas.txt");
  const eas = path.join(base, "eas");
  fs.writeFileSync(
    eas,
    `#!/bin/sh\necho "eas $*" >> "${chamadas}"\n${buildFalha ? "exit 1" : `echo '[{"artifacts":{"buildUrl":"file://${apk}"}}]'`}\n`,
    { mode: 0o755 },
  );
  const linhas = Array.from({ length: aparelhos }, (_, i) => `emulador-${i}\\tdevice`).join("\\n");
  const adb = path.join(base, "adb");
  fs.writeFileSync(
    adb,
    `#!/bin/sh\necho "adb $*" >> "${chamadas}"\nif [ "$1" = "devices" ]; then printf 'List of devices attached\\n${linhas}\\n'; fi\nexit 0\n`,
    { mode: 0o755 },
  );
  const rodar = (args: string[] = [], resposta = "sim\n") =>
    spawnSync("bash", [SCRIPT, ...args], {
      cwd: repo,
      input: resposta,
      encoding: "utf8",
      env: { ...ambiente, VUPTH_EAS: eas, VUPTH_ADB: adb },
    });
  const lidas = () => (fs.existsSync(chamadas) ? fs.readFileSync(chamadas, "utf8") : "");
  return { repo, rodar, lidas };
}

describe("tools/app-de-teste.sh (DEC-285)", () => {
  it("recusa fora da dev", () => {
    const t = montar();
    git(t.repo, "switch", "-q", "-c", "feat/x");
    const r = t.rodar();
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("sai só da dev");
    expect(t.lidas()).toBe("");
  });

  it("recusa com mudança não commitada", () => {
    const t = montar();
    fs.writeFileSync(path.join(t.repo, "b.txt"), "b");
    const r = t.rodar();
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("não commitada");
  });

  it("recusa com a dev local diferente da origin/dev", () => {
    const t = montar();
    fs.writeFileSync(path.join(t.repo, "c.txt"), "c");
    git(t.repo, "add", ".");
    git(t.repo, "commit", "-q", "-m", "local");
    const r = t.rodar();
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("não é a origin/dev");
  });

  it("recusa opção desconhecida", () => {
    expect(montar().rodar(["--gerar"]).stderr).toContain("opção desconhecida");
  });

  it("sem o \"sim\" não gera nada", () => {
    const t = montar();
    const r = t.rodar([], "s\n");
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("cancelado");
    expect(t.lidas()).toBe("");
  });

  it("--simular mostra app, perfil, commit e os passos, sem chamar o eas", () => {
    const t = montar();
    const r = t.rodar(["--simular"], "");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("com.vupth.client.preview");
    expect(r.stdout).toContain("Perfil: preview");
    expect(r.stdout).toContain("feat: primeiro");
    expect(r.stdout).toContain("--profile preview");
    expect(t.lidas()).toBe("");
  });

  it("com um aparelho: gera no perfil preview e instala", () => {
    const t = montar({ aparelhos: 1 });
    const r = t.rodar();
    expect(r.status).toBe(0);
    expect(t.lidas()).toMatch(/eas build --profile preview --platform android --non-interactive --wait --json/);
    expect(t.lidas()).toMatch(/adb install -r .*app\.apk/);
    expect(r.stdout).toContain("✅ Instalado");
  });

  it.each([0, 2])("com %i aparelhos: não instala e mostra o link", (n) => {
    const t = montar({ aparelhos: n });
    const r = t.rodar();
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("Link de instalação: file://");
    expect(t.lidas()).not.toMatch(/adb install/);
  });

  it("build que falha no EAS avisa e não instala", () => {
    const t = montar({ buildFalha: true });
    const r = t.rodar();
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("build no EAS falhou");
    expect(t.lidas()).not.toMatch(/adb install/);
  });

  it("os comandos git do teste não vazam para o repositório de verdade (GIT_* limpos)", () => {
    expect(Object.keys(ambiente).some((nome) => nome.startsWith("GIT_"))).toBe(false);
  });

  it("nenhum token ou login gravado no script", () => {
    const s = fs.readFileSync(SCRIPT, "utf8");
    expect(s).not.toMatch(/EXPO_TOKEN|eas login|--token/);
  });
});
