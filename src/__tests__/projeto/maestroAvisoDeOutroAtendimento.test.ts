import fs from "fs";
import path from "path";

// aviso-de-outro-atendimento: a etapa 60 põe a mesma conta em duas lojas e confere que o aviso da B não mexe na fila da A.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("etapa 60: aviso de outro atendimento", () => {
  const etapa = ler(".maestro/etapas/60_aviso_de_outro_atendimento.yaml");
  const avulsa = ler(".maestro/avulsas/60_aviso_de_outro_atendimento.yaml");
  const script = ler(".maestro/scripts/fila_pela_api.js");

  it("só entra na loja B depois de o app guardar a fila da loja A", () => {
    expect(etapa.indexOf('ACAO: "entrar"')).toBeGreaterThan(etapa.indexOf("60.05 ·"));
    expect(etapa.indexOf('ACAO: "iniciar"')).toBeGreaterThan(etapa.indexOf('ACAO: "entrar"'));
    expect(etapa.indexOf('ACAO: "finalizar"')).toBeGreaterThan(etapa.indexOf("60.13 ·"));
  });

  it("depois de cada aviso, a tela segue Aguardando com o profissional da loja A", () => {
    const [, inicio, fim] = etapa.split(/ACAO: "(?:iniciar|finalizar)"/);
    for (const parte of [inicio, fim]) {
      expect(parte).toMatch(/fechar_avisos_ao_vivo[\s\S]*id: "queue-position"[\s\S]*text: \$\{PROF_A\}[\s\S]*assertNotVisible/);
    }
    const tela = ler("src/screens/QueueStatus.tsx");
    for (const id of ["queue-position", "queue-professional", "finish-home"]) expect(tela).toContain(`testID="${id}"`);
    expect(tela).toContain('IN_PROGRESS: "Em atendimento"');
  });

  // cliente-em-duas-lojas (DEC-599): com as duas filas abertas, Atendimentos mostra as duas.
  it("antes do início na loja B, confere o card dela em Atendimentos e volta para a fila da A", () => {
    const trecho = etapa.slice(etapa.indexOf("60.07a ·"), etapa.indexOf('ACAO: "iniciar"'));
    expect(trecho).toMatch(/outro-atendimento-horario-\.\*[\s\S]*60_as_duas_lojas[\s\S]*text: "Início"[\s\S]*id: "queue-position"/);
    expect(ler("src/components/CardDeOutroAtendimento.tsx")).toContain("testID={`outro-atendimento-horario-${atendimento.id}`}");
  });

  it("inicia e finaliza o atendimento pedido, e não o primeiro em aberto", () => {
    expect(script).toContain("(!qual || a.id === qual)");
    expect(etapa.match(/ATENDIMENTO_ID: \$\{output\.ATENDIMENTO_ID\}/g)).toHaveLength(2);
  });

  it("guarda a loja A e marca a conta da loja B para a limpeza, antes de montar a B", () => {
    const guarda = avulsa.indexOf("output.EMAIL_CONSULTA = 'prop_c' + output.TAG + 'b@teste.com'");
    expect(guarda).toBeGreaterThan(0);
    expect(guarda).toBeLessThan(avulsa.indexOf("loja_aberta.js"));
    expect(ler(".maestro/scripts/loja_aberta.js")).toContain('var email = "prop_c" + TAG + "@teste.com";');
  });
});
