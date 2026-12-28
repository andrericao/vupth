import fs from "fs";
import path from "path";

const ler = (p: string) => fs.readFileSync(path.join(process.cwd(), ".maestro", p), "utf8");
const SCRIPTS = fs.readdirSync(path.join(process.cwd(), ".maestro/scripts")).filter((f) => f.endsWith(".js"));

// cpf-do-cliente (DEC-522): com o Asaas ligado, quem entra na fila ou agenda sem CPF é recusado.
describe("Maestro — o CPF das contas de teste", () => {
  it("todo script que entra na fila, agenda ou pede troca informa o CPF antes", () => {
    const entram = SCRIPTS.filter((f) => /pedir\("POST", "\/(attendances(\/intentions)?|swap-offers)"/.test(ler(`scripts/${f}`)));
    expect(entram.sort()).toEqual(["fechar_fila.js", "fila_pela_api.js", "marcar_amanha.js", "pagamento_pendente.js", "vaga_pela_api.js"]);
    for (const f of [...entram, "cliente.js"]) {
      const s = ler(`scripts/${f}`);
      expect(s).toContain('pedir("PUT", "/clients/me/cpf"');
      const chamada = s.search(/^(?!function).*informarCpf\(token(Fila)?\);/m);
      expect(chamada).toBeGreaterThan(0);
      const entrada = s.search(/pedir\("POST", "\/(attendances|swap-offers)/);
      if (entrada > 0) expect(chamada).toBeLessThan(entrada);
    }
  });

  it("a conta criada pela tela informa na tela, só quando a bolinha pede", () => {
    expect(ler("etapas/02_cadastro.yaml")).toContain("../apoio/informar_cpf.yaml");
    expect(ler("apoio/informar_cpf.yaml")).toMatch(/when:\n\s+visible:\n\s+id: "aba-aviso"/);
  });
});
