import { spawnSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";

// ota-producao-direto-100 (DEC-243, André 25/11): a produção sobe direto a 100%; `tools/ota-voltar.sh`
// republica o último update bom. Aqui o `eas` é um script falso que anota as chamadas.
const ROOT = path.resolve(__dirname, "../../..");
const SCRIPT = path.join(ROOT, "tools/ota-voltar.sh");
const DOIS = '{"currentPage":[{"group":"g-ruim","message":"feat: quebrou"},{"group":"g-bom","message":"fix: estavel"}]}';

function rodar(args: string[], resposta = "", lista = DOIS) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "ota-voltar-"));
  const bin = path.join(base, "bin");
  fs.mkdirSync(bin);
  const chamadas = path.join(base, "chamadas.txt");
  fs.writeFileSync(
    path.join(bin, "eas"),
    `#!/bin/sh\necho "$@" >> "${chamadas}"\nif [ "$1" = "update:list" ]; then echo '${lista}'; fi\nexit 0\n`,
    { mode: 0o755 },
  );
  const r = spawnSync("bash", [SCRIPT, ...args], {
    input: resposta,
    encoding: "utf8",
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
  });
  const feitas = fs.existsSync(chamadas) ? fs.readFileSync(chamadas, "utf8").trim().split("\n") : [];
  return { r, feitas };
}
const republicou = (feitas: string[]) => feitas.some((l) => /^update:republish --group g-bom /.test(l));

describe("OTA da produção direto a 100% (DEC-243)", () => {
  const ci = fs.readFileSync(path.join(ROOT, ".github/workflows/ci.yml"), "utf8");
  const rollback = fs.readFileSync(path.join(ROOT, ".github/workflows/auto-rollback.yml"), "utf8");

  it("o CI publica a produção sem escadinha, depois da guarda (DEC-152)", () => {
    expect(ci).toMatch(
      /eas update --branch production --environment production --platform android --force-end-active-rollout --message /,
    );
    // Sem escadinha: nenhum rollout parcial. Rollout aberto de antes (PR #170) é encerrado pela flag acima.
    expect(ci).not.toMatch(/rollout-percentage/);
    expect(ci).toMatch(/Publish OTA \(main -> production\)\n\s+if: github.ref == 'refs\/heads\/main' && steps.guarda.outcome == 'success'/);
  });

  // ota-preview-com-o-ambiente (28/12): sem --environment, as variáveis criadas no Expo não entram no pacote.
  it("cada OTA do CI leva o ambiente do Expo do seu canal, e a API continua a do canal", () => {
    const passo = (nome: string) => {
      const inicio = ci.indexOf(`- name: ${nome}`);
      expect(inicio).toBeGreaterThan(0);
      const fim = ci.indexOf("- name: ", inicio + 10);
      return ci.slice(inicio, fim);
    };
    const preview = passo("Publish OTA (dev -> preview)");
    expect(preview).toMatch(/eas update --branch preview --environment preview /);
    expect(preview).toMatch(/EXPO_PUBLIC_API_ENV: staging\n/);
    const producao = passo("Publish OTA (main -> production)");
    expect(producao).toMatch(/eas update --branch production --environment production /);
    expect(producao).toMatch(/EXPO_PUBLIC_API_ENV: prod\n/);
  });

  it("todo eas update publica só para Android (DEC-244)", () => {
    const publicar = fs.readFileSync(path.join(ROOT, ".maestro/publicar-ota.sh"), "utf8");
    const chamadas = [...ci.matchAll(/eas update --[^\n]*/g), ...publicar.matchAll(/update --branch[^\n]*/g)].map((m) => m[0]);
    expect(chamadas.length).toBeGreaterThanOrEqual(4);
    for (const c of chamadas) expect(c).toContain("--platform android");
  });

  it("o auto-rollback da main volta o OTA ao último bom só se o mais novo é o do commit ruim", () => {
    expect(rollback).toMatch(/tools\/ota-voltar\.sh voltar --sim --se "\$SUBJECT"/);
    expect(rollback).toMatch(/head_branch == 'main'/);
  });

  it("voltar pergunta, mostra os dois e republica o bom", () => {
    const { r, feitas } = rodar(["voltar"], "s\n");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("g-ruim");
    expect(r.stdout).toContain("g-bom");
    expect(republicou(feitas)).toBe(true);
  });

  it("sem confirmar, não muda nada", () => {
    const { r, feitas } = rodar(["voltar"], "n\n");
    expect(r.status).toBe(0);
    expect(feitas.some((l) => l.startsWith("update:republish"))).toBe(false);
  });

  it("--sim republica sem perguntar", () => {
    expect(republicou(rodar(["voltar", "--sim"]).feitas)).toBe(true);
  });

  it("--se só volta quando o mais novo é o do commit ruim", () => {
    expect(republicou(rodar(["voltar", "--sim", "--se", "feat: quebrou"]).feitas)).toBe(true);
    const outro = rodar(["voltar", "--sim", "--se", "feat: outro commit"]);
    expect(outro.r.status).toBe(0);
    expect(republicou(outro.feitas)).toBe(false);
  });

  it("com menos de dois updates não há o que voltar", () => {
    const { r, feitas } = rodar(["voltar", "--sim"], "", '{"currentPage":[{"group":"g-so","message":"x"}]}');
    expect(r.status).toBe(2);
    expect(feitas.some((l) => l.startsWith("update:republish"))).toBe(false);
  });

  it("status só lista; ação ou opção desconhecida sai com erro", () => {
    expect(rodar(["status"]).feitas[0]).toMatch(/^update:list --branch production /);
    expect(rodar(["zzz"]).r.status).toBe(64);
    expect(rodar(["voltar", "--talvez"]).r.status).toBe(64);
  });
});
