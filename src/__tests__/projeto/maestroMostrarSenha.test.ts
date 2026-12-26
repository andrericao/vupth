import fs from "fs";
import path from "path";

// recursos-sem-teste (CLI-28): a etapa 09 mostra e esconde a senha antes de entrar.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 09 — mostrar a senha", () => {
  const etapa = ler(".maestro/etapas/09_login.yaml");

  it("mostra, confere, esconde e confere, antes do Entrar", () => {
    expect(etapa).toMatch(
      /input-ver-senha"[\s\S]*assertVisible:\n\s*text: "\$\{SENHA\}"[\s\S]*input-ver-senha"[\s\S]*assertNotVisible:\n\s*text: "\$\{SENHA\}"[\s\S]*id: "primary-login"/,
    );
  });

  it("o olho existe no campo, e a tela de entrada tem um só", () => {
    expect(ler("src/components/Input2.tsx")).toContain('testID="input-ver-senha"');
    expect(ler("src/screens/Login.tsx").match(/isPassword/g)).toHaveLength(1);
  });
});
