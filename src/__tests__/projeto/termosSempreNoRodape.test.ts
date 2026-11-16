import fs from "fs";
import path from "path";

// termos-sempre-no-rodape (André, 14/11): "Termos de uso · Política de privacidade" é o ÚLTIMO elemento da tela,
// na mesma posição em todos os fronts: abaixo do Sair da conta e abaixo da versão do app.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, "src/screens", f), "utf8");

describe("os links legais são o último elemento da tela", () => {
  it.each([
    ["Onboarding.tsx", 'testID="versao-entrada"'],
    ["Login.tsx", 'testID="versao-login"'],
    ["Settings.tsx", 'testID="versao-visitante"'],
  ])("%s: a versão vem antes dos links", (arquivo, versao) => {
    const s = ler(arquivo);
    expect(s.indexOf(versao)).toBeGreaterThan(-1);
    expect(s.indexOf("<LinksLegais")).toBeGreaterThan(s.indexOf(versao));
  });

  it("Settings: o Sair da conta vem antes dos links", () => {
    const s = ler("Settings.tsx");
    expect(s.indexOf("<LinksLegais")).toBeGreaterThan(s.indexOf('testID="logout"'));
  });

  it("SignUp: o aviso de concordância vem antes dos links", () => {
    const s = ler("SignUp.tsx");
    expect(s.indexOf("<LinksLegais")).toBeGreaterThan(s.indexOf("Ao continuar você concorda"));
  });

  it("em cada tela, nenhum elemento depois dos links no mesmo bloco", () => {
    for (const f of ["Onboarding.tsx", "Login.tsx", "Settings.tsx", "SignUp.tsx"]) {
      const s = ler(f);
      const depois = s.slice(s.indexOf("<LinksLegais"));
      const resto = depois.slice(depois.indexOf("/>") + 2, depois.indexOf("</VStack>"));
      expect(resto.trim()).toBe("");
    }
  });
});
