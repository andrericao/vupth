import fs from "fs";
import path from "path";
import { detalheDaVaga, tituloDaVaga } from "@domain/vaga/vaga";

const ler = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

// testar-vaga-por-desistencia (DEC-591): a etapa 62 confere os textos e toca nos botões que o app tem.
describe("Maestro 62 — vaga por desistência", () => {
  const etapa = ler(".maestro/etapas/62_vaga_por_desistencia.yaml");
  const avulsa = ler(".maestro/avulsas/62_vaga_por_desistencia.yaml");
  const script = ler(".maestro/scripts/vaga_pela_api.js");
  const modal = ler("src/components/ModalDaVaga.tsx");
  const textos = [...etapa.matchAll(/^ {4,6}(?:text: |visible: )"([^"]+)"$/gm)].map((m) => m[1]);
  const casa = (frase: string) => textos.some((t) => new RegExp(`^(?:${t})$`).test(frase));

  it("procura os textos do app", () => {
    expect(casa(tituloDaVaga({ startsAt: "2026-12-26T15:00:00Z" }))).toBe(true);
    expect(casa(detalheDaVaga({ freeMinutes: 40 }))).toBe(true);
    for (const frase of ["Outra pessoa aceitou antes. O seu horário continua o mesmo.", "A vaga é sua", "Você entrou na fila. Veja o horário em Atendimentos."]) {
      expect(modal).toContain(frase);
      expect(casa(frase)).toBe(true);
    }
    expect(casa("Se abrir uma vaga com Prof1 hoje, avisamos. Quem aceitar primeiro leva.")).toBe(true);
    expect(ler("src/screens/ServiceSelection.tsx")).toContain("hoje, avisamos. Quem aceitar primeiro leva.`");
    expect(casa("Avisar se abrir vaga · até 23:59")).toBe(true);
    expect(ler("src/components/AvisosDeVaga.tsx")).toContain("Avisar se abrir vaga · ${ate(");
  });

  it("os botões que ela toca existem", () => {
    for (const id of ["vaga-popup", "vaga-aceitar", "vaga-preenchida", "vaga-ok"]) {
      expect(etapa).toContain(`id: "${id}"`);
      expect(modal).toContain(`testID="${id}"`);
    }
    expect(etapa).toContain('id: "more-option-vaga"');
    expect(ler("src/screens/ServiceSelection.tsx")).toContain('key: "vaga"');
    expect(ler("src/components/AvisosDeVaga.tsx")).toContain("aviso-de-vaga-cancelar-${aviso.id}");
  });

  it("primeiro outro cliente leva, depois o do app; o pedido e o aceite dele são pela tela", () => {
    expect([...etapa.matchAll(/ACAO: "([\w-]+)"/g)].map((m) => m[1])).toEqual([
      "monitorar", "entrar-dois", "desistir", "levar", "esvaziar", "entrar-dois", "desistir",
    ]);
    expect(etapa.indexOf('ACAO: "levar"')).toBeLessThan(etapa.indexOf('id: "vaga-preenchida"'));
    expect(etapa.lastIndexOf('ACAO: "desistir"')).toBeLessThan(etapa.indexOf('id: "vaga-aceitar"'));
  });

  it("a barba cabe na vaga do corte, e o que sobra não abre outra", () => {
    const corte = Number(/MINUTOS: "(\d+)"/.exec(avulsa)![1]);
    const barba = Number(/estimatedMinutes: (\d+)/.exec(script)![1]);
    expect(barba).toBeLessThan(corte);
    expect(corte - barba).toBeLessThan(barba);
  });

  it("no fim, apaga também as contas da segunda desistência", () => {
    expect(avulsa).toContain("limpar.yaml");
    expect(avulsa).toContain("output.EMAIL_CONSULTA = output.FRENTE_2 + ',' + output.TRAS_2");
    expect(ler(".maestro/apoio/limpar.yaml")).toContain("output.EMAIL_CONSULTA");
  });
});
