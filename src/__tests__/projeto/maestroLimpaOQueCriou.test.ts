import fs from "fs";
import path from "path";

// teste-apaga-o-que-criou (DEC-469, André 22/12): toda etapa avulsa apaga, no fim, as contas que criou no staging,
// pelo fluxo de exclusão do app — nunca por atalho no banco — e sem apagar o que não criou.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");
const AVULSAS = fs.readdirSync(path.join(ROOT, ".maestro/avulsas")).filter((f) => f.endsWith(".yaml"));

describe("Maestro — a etapa apaga o que criou (DEC-469)", () => {
  const script = ler(".maestro/scripts/limpar_contas.js");

  it.each(AVULSAS)("%s chama a limpeza no onFlowComplete (roda passe ou falhe)", (arquivo) => {
    const texto = ler(`.maestro/avulsas/${arquivo}`);
    const cabecalho = texto.slice(0, texto.indexOf("\n---\n"));
    expect(cabecalho).toMatch(/onFlowComplete:/);
    expect(cabecalho).toContain("file: ../apoio/limpar.yaml");
  });

  it("apaga pelo mesmo pedido do app (DELETE /profile/delete/me com a senha atual)", () => {
    const servico = ler("src/services/profileService.ts");
    expect(servico).toContain("api.delete('/profile/delete/me'");
    expect(servico).toContain("current_password: currentPassword");
    expect(script).toContain('tentar("DELETE", "/profile/delete/me", { current_password: senha }');
    expect(script).toContain("var senha = SENHA;");
  });

  it("só as contas da TAG da etapa: cada prefixo que os fluxos criam, e nenhuma conta fixa", () => {
    for (const prefixo of ["client_c", "client_o", "client_t", "prop_c", "fila_c"]) {
      expect(script).toContain(`"${prefixo}"`);
    }
    expect(script).toMatch(/if \(tag\) PREFIXOS\.forEach/);
    expect(script).not.toMatch(/owner\d|painel-teste|\/admin\//);
  });

  it("os prefixos cobrem os e-mails que os scripts e as avulsas criam", () => {
    const fontes = [
      ...fs.readdirSync(path.join(ROOT, ".maestro/scripts")).map((f) => ler(`.maestro/scripts/${f}`)),
      ...AVULSAS.map((f) => ler(`.maestro/avulsas/${f}`)),
      ler(".maestro/apoio/preparo.yaml"),
    ].join("\n");
    const criados = new Set<string>();
    for (const m of fontes.matchAll(/["']([a-z]+_[a-z])["'] \+ (?:output\.)?TAG/g)) criados.add(m[1]);
    expect(criados.size).toBeGreaterThan(0);
    for (const prefixo of criados) expect(script).toContain(`"${prefixo}"`);
  });

  it("nunca derruba a etapa: erro de rede ou recusa só viram linha no log", () => {
    expect(script).toMatch(/try \{[\s\S]*http\.request[\s\S]*\} catch/);
    expect(script).not.toMatch(/throw /);
  });

  it("o que a limpeza fez vai ao relatorio da rodada (sobra na rodada verde)", () => {
    expect(ler(".maestro/bateria.sh")).toMatch(/grep -h "JsConsole: limpeza" "\$pasta\/maestro\.log"[\s\S]*relatorio\.txt/);
  });

  it("a 16b troca a senha e o e-mail: a limpeza acha a conta com os novos", () => {
    const etapa = ler(".maestro/etapas/16b_senha_e_email.yaml");
    expect(etapa).toContain('text: "Teste@1234"');
    expect(script).toContain('senha = "Teste@1234"');
    expect(etapa).toContain("output.EMAIL_CONSULTA = 'client_c' + TAG + 'novo@teste.com'");
  });

  it("a 16b confere a recusa do e-mail de outra conta (Backend #219), com print", () => {
    const etapa = ler(".maestro/etapas/16b_senha_e_email.yaml");
    expect(etapa).toContain('visible: "Este e-mail já está em uso.*"');
    expect(etapa).toContain('NOME: "16b_email_repetido"');
    // O toque vai no fim do campo (o eraseText so apaga a esquerda do cursor), e o texto e conferido antes do Salvar.
    expect(etapa.match(/point: "95%,50%"/g)).toHaveLength(2);
    const conferido = etapa.indexOf("16.11c2");
    expect(conferido).toBeGreaterThan(etapa.indexOf("16.11c ·"));
    expect(etapa.indexOf("16.11e ·")).toBeGreaterThan(conferido);
    expect(ler("src/domain/erros/mensagemDoErro.ts")).toContain("EMAIL_NOT_AVAILABLE: 'Este e-mail já está em uso.'");
  });

  it("a conta de consulta das campanhas (25, 26) entra como EXTRA", () => {
    expect(ler(".maestro/apoio/limpar.yaml")).toContain("output.EMAIL_CONSULTA");
  });
});
