import fs from "fs";
import path from "path";

// codigo-de-inicio (DEC-303/368): a 42 prova o caminho do código (errado recusado, certo inicia) com os dois apps; a
// 43, a pergunta "Foi você?" do início sem código.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

function emOrdem(texto: string, passos: string[]) {
  let ultimo = -1;
  for (const p of passos) {
    const i = texto.indexOf(p, ultimo + 1);
    expect({ passo: p, achou: i > ultimo }).toEqual({ passo: p, achou: true });
    ultimo = i;
  }
}

describe("Maestro 42 e 43 — código de início", () => {
  const bateria = ler(".maestro/bateria.sh");
  const e42 = ler(".maestro/etapas/42_conjunta_codigo_de_inicio.yaml");
  const e43 = ler(".maestro/etapas/43_inicio_sem_codigo.yaml");

  it("a 42 roda por padrão, como conjunta; a 43 espera o conserto do WebSocket no aparelho", () => {
    expect(bateria).toMatch(/ETAPAS_PADRAO="[^"]*\b39 42\b[^"]*"/);
    expect(bateria).toMatch(/CONJUNTAS="[^"]*\b42\b[^"]*"/);
    expect(bateria).not.toMatch(/ETAPAS_PADRAO="[^"]*\b43\b/);
  });

  it("as avulsas preparam a conta, entram na fila e rodam a etapa", () => {
    for (const [n, arq] of [["42", "42_conjunta_codigo_de_inicio"], ["43", "43_inicio_sem_codigo"]]) {
      const avulsa = ler(`.maestro/avulsas/${arq}.yaml`);
      expect(avulsa).toContain(`ETAPA: "${n}"`);
      emOrdem(avulsa, ['ACAO: "entrar"', `etapas/${arq}.yaml`]);
    }
  });

  it("a 42 lê o código no Client, erra, acerta e o atendimento começa, nesta ordem", () => {
    emOrdem(e42, [
      'id: "codigo-de-inicio-valor"', "copyTextFrom", "abrir_partner.yaml", "Iniciar próximo",
      "${output.CODIGO_ERRADO}", "Código errado", "${output.CODIGO}", 'visible: "Finalizar"', "stopApp: false", "Foi você",
    ]);
  });

  it("a 43 inicia sem código pela API, e o cliente responde a pergunta", () => {
    emOrdem(e43, ['id: "codigo-de-inicio-valor"', 'ACAO: "iniciar-sem-codigo"', "Foi você", 'text: "Fui eu"']);
    expect(ler(".maestro/scripts/fila_pela_api.js")).toContain("without_code_reason");
  });

  it("os textos e os ids que os fluxos procuram existem no app", () => {
    expect(ler("src/components/CodigoDeInicio.tsx")).toContain('testID="codigo-de-inicio-valor"');
    const pergunta = ler("src/utils/inicioSemCodigo.ts");
    for (const t of ["Foi você?", "Fui eu", "Não foi possível enviar a sua resposta."]) expect(pergunta).toContain(t);
  });
});
