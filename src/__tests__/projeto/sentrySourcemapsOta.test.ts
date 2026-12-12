import fs from "fs";
import path from "path";

// sentry-sourcemaps-ota (DEC-277, André 01/12): o erro do OTA chega ao Sentry legível (arquivo e linha).
const ROOT = path.resolve(__dirname, "../../..");
const ler = (arquivo: string) => fs.readFileSync(path.join(ROOT, arquivo), "utf8");

describe("Sentry: source maps a cada OTA (DEC-277)", () => {
  it("o metro usa a configuração do Sentry (Debug ID no bundle) e mantém o SVG e o resolver da web", () => {
    const metro = ler("metro.config.js");
    expect(metro).toMatch(/getSentryExpoConfig\(__dirname\)/);
    expect(metro).not.toMatch(/getDefaultConfig\(/);
    expect(metro).toMatch(/react-native-svg-transformer\/expo/);
    expect(metro).toMatch(/web-shims\/expo-secure-store\.js/);
  });

  it("o job do OTA envia os mapas depois do eas update, sem token no repositório e sem derrubar o CI", () => {
    const ci = ler(".github/workflows/ci.yml");
    const passo = ci.slice(ci.indexOf("- name: Source maps do OTA para o Sentry"));
    expect(passo).toMatch(/npx sentry-expo-upload-sourcemaps dist/);
    expect(passo).toMatch(/SENTRY_AUTH_TOKEN: \$\{\{ secrets\.SENTRY_AUTH_TOKEN \}\}/);
    expect(passo).toMatch(/continue-on-error: true/);
    expect(passo).toMatch(/steps\.guarda\.outcome == 'success'/);
    // Depois dos dois `eas update` (preview e produção): o dist/ é o que eles geraram.
    expect(ci.indexOf("Source maps do OTA")).toBeGreaterThan(ci.lastIndexOf("eas update --branch"));
  });

  it("a release continua sendo o commit", () => {
    expect(ler("src/utils/sentry.ts")).toMatch(/release: commit \?\? undefined/);
  });

  it("o plugin do app.json diz a org e o projeto que o upload usa", () => {
    const plugin = JSON.parse(ler("app.json")).expo.plugins.find(
      (p: unknown) => Array.isArray(p) && p[0] === "@sentry/react-native/expo",
    );
    expect(plugin[1]).toEqual(expect.objectContaining({ organization: "vupth", project: "vupth-client" }));
  });
});

// teste-no-pc (DEC-278): o GitHub usa o mesmo Node do PC, o do .nvmrc, para os dois resultados baterem.
describe("Node do CI = .nvmrc (DEC-278)", () => {
  it.each([".github/workflows/ci.yml", ".github/workflows/auto-rollback.yml"])("%s lê o .nvmrc, sem versão fixa", (arquivo) => {
    const yml = ler(arquivo);
    expect(yml).toMatch(/node-version-file: \.nvmrc/);
    expect(yml).not.toMatch(/node-version: \d+/);
    expect(yml).not.toMatch(/deps-node\d+-/);
  });
});
