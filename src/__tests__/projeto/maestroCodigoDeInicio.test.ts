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

  it("as duas rodam por padrão; a 42 é conjunta (abre o Partner)", () => {
    expect(bateria).toMatch(/ETAPAS_PADRAO="[^"]*\b39 42 43\b[^"]*"/);
    expect(bateria).toMatch(/CONJUNTAS="[^"]*\b42\b[^"]*"/);
    expect(bateria).not.toMatch(/CONJUNTAS="[^"]*\b43\b/);
  });

  it("as avulsas só rodam com a chave ligada, e finalizam o atendimento que abriram", () => {
    for (const [n, arq] of [["42", "42_conjunta_codigo_de_inicio"], ["43", "43_inicio_sem_codigo"]]) {
      const avulsa = ler(`.maestro/avulsas/${arq}.yaml`);
      expect(avulsa).toContain(`ETAPA: "${n}"`);
      emOrdem(avulsa, ["limpar.yaml", "codigo_ligado.js", "PULADO-CODIGO: ", 'ACAO: "entrar"', `etapas/${arq}.yaml`, 'ACAO: "finalizar"']);
    }
  });

  it("a 42 compara o código da tela com o do servidor, erra, acerta e o atendimento começa, nesta ordem", () => {
    emOrdem(e42, [
      'ACAO: "ler-codigo"', "Código de atendimento ${output.CODIGO_FALADO}", "abrir_partner.yaml", "Iniciar próximo",
      "${output.CODIGO_ERRADO}", "Código errado", "${output.CODIGO}", 'visible: "Finalizar"', "stopApp: false", "Foi você",
    ]);
  });

  it("a 43 inicia sem código pela API, e o cliente responde a pergunta", () => {
    emOrdem(e43, ['id: "codigo-de-inicio-valor"', 'ACAO: "iniciar-sem-codigo"', "Foi você", 'text: "Fui eu"']);
    expect(ler(".maestro/scripts/fila_pela_api.js")).toContain("without_code: true");
  });

  it("os textos e os ids que os fluxos procuram existem no app", () => {
    const codigo = ler("src/components/CodigoDeInicio.tsx");
    expect(codigo).toContain('testID="codigo-de-inicio-valor"');
    expect(codigo).toContain("`Código de atendimento ${codigo.split('').join(' ')}`");
    const pergunta = ler("src/utils/inicioSemCodigo.ts");
    for (const t of ["Foi você?", "Fui eu", "Não foi possível enviar a sua resposta."]) expect(pergunta).toContain(t);
  });
});
