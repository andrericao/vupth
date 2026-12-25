import fs from "fs";
import path from "path";

// teste-do-essencial (DEC-157): logar, marcar um serviço e pagar. O Maestro 00b roda primeiro e, se falha, a
// bateria para. Aqui: o fluxo existe, está ligado na bateria e usa ids que o app de fato tem.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");
const fontes = (dir: string): string =>
  fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })
    .map((e) => (e.name === "__tests__" ? "" : e.isDirectory() ? fontes(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) ? ler(`${dir}/${e.name}`) : ""))
    .join("\n");

describe("Maestro 00b — teste de fumaça", () => {
  const etapa = ler(".maestro/etapas/00b_fumaca.yaml");
  const bateria = ler(".maestro/bateria.sh");

  it("a avulsa loga, abre a loja, escolhe o serviço e roda a etapa", () => {
    const avulsa = ler(".maestro/avulsas/00b_fumaca.yaml");
    expect(avulsa).toMatch(/etapas\/09_login\.yaml/);
    expect(avulsa).toMatch(/apoio\/abrir_a_loja\.yaml/);
    expect(avulsa).toMatch(/apoio\/escolher_servico\.yaml/);
    expect(avulsa).toMatch(/etapas\/00b_fumaca\.yaml/);
  });

  it("roda primeiro, sempre, e a falha para a bateria", () => {
    expect(bateria).toMatch(/ETAPAS_PADRAO="00b 01 /);
    expect(bateria).toMatch(/\[ "\$n" != "00b" \] && aprovada/);
    expect(bateria).toMatch(/if \[ "\$n" = "00b" \]; then[\s\S]*?break/);
    expect(bateria).toMatch(/CONJUNTAS="00b /);
  });

  it("tem fases: versão, fumaça com teto (celular 1200 s, DEC-367; emulador 600 s por chamada), e só depois a regressão", () => {
    expect(bateria).toMatch(/--fumaca\) FASE="fumaca"/);
    expect(bateria).toMatch(/--regressao\) FASE="regressao"/);
    expect(bateria).toMatch(/emulador\) FUMACA_PRAZO="\$\{FUMACA_PRAZO:-600\}"/);
    expect(bateria).toMatch(/\*\) FUMACA_PRAZO="\$\{FUMACA_PRAZO:-1200\}"/);
    expect(bateria).toMatch(/case "\$nome" in 00b_\*\) prazo="\$FUMACA_PRAZO"/);
    expect(bateria).toMatch(/A regressao so roda depois da fumaca verde neste commit/);
    expect(ler(".maestro/avulsas/00b_fumaca.yaml")).toMatch(/tags:\s*\n\s*- smoke/);
  });

  it("pergunta se verifica a atualização; não, segue direto aos testes", () => {
    expect(bateria).toMatch(/Verificar a atualização do app antes dos testes\?/);
    expect(bateria).toMatch(/--sem-atualizacao\) ATUALIZAR="n"/);
    expect(bateria).toMatch(/ATUALIZAR" = "n" \]; then\s+VERSAO_OK=2/);
  });

  it("responde ao Partner com um botão que existe (Não recebi), não \"Ainda não\"", () => {
    expect(etapa).toMatch(/PAGAMENTO: "Não recebi"/);
    expect(ler(".maestro/etapas/22_conjunta_finalizar_e_avaliar.yaml")).toMatch(/PAGAMENTO: "Não recebi"/);
  });

  it("sem chave Pix: o modal não mostra Pix e o cliente só avisa que pagou (fumaca-pagamento-modo-teste)", () => {
    const modal = ler("src/components/ModalDePagamento.tsx");
    expect(etapa).toContain('id: "pix-status"');
    expect(modal).toContain('testID="pix-status"');
    expect(etapa).toMatch(/chave pix\|copia e cola/);
    expect(etapa.indexOf("00b.09b")).toBeLessThan(etapa.indexOf("00b.10"));
  });

  // tirar-faixa-de-ambiente (André, 03/11): a faixa saiu do topo; a fumaça não a procura mais.
  it("não confere a faixa de ambiente, que saiu do topo", () => {
    expect(etapa).not.toContain('id: "faixa-de-ambiente"');
    expect(ler("App.tsx")).not.toContain("FaixaDeAmbiente");
  });

  it("diz que não prova o dinheiro nem o Pix do gateway", () => {
    expect(etapa).toMatch(/NÃO prova: dinheiro real nem o Pix do Asaas/);
  });

  it("espera a fila pelo helper que fecha o aviso da estimativa", () => {
    expect(etapa).toMatch(/apoio\/esperar_a_fila\.yaml/);
    expect(ler(".maestro/apoio/esperar_a_fila.yaml")).toContain("queue-position");
  });

  // fumaca-em-duas-chamadas (André, 07/11): o emulador cai do adb com ~630 s de Maestro seguido.
  describe("no emulador, a fumaça vira duas chamadas do Maestro", () => {
    const rotulos = (yaml: string) => [...yaml.matchAll(/label: "(00b\.[A-Z0-9]+) ·/g)].map((m) => m[1]);
    const inteira = ler(".maestro/avulsas/00b_fumaca.yaml");
    const parte1 = ler(".maestro/partes/00b_fumaca_1.yaml");
    const parte2 = ler(".maestro/partes/00b_fumaca_2.yaml");

    it("as duas partes têm os passos da avulsa, na mesma ordem", () => {
      const retomada = ["00b.R1", "00b.R2"];
      expect([...rotulos(parte1), ...rotulos(parte2).filter((r) => !retomada.includes(r))]).toEqual(rotulos(inteira));
    });

    it("corta depois do login, sem reabrir nem limpar o app na 2a parte", () => {
      expect(rotulos(parte1).at(-1)).toBe("00b.L0");
      expect(parte2).not.toMatch(/clearState|launchApp|apoio\/preparo/);
    });

    it("só o perfil emulador divide; o celular segue numa chamada", () => {
      expect(bateria).toMatch(/emulador:00b_fumaca\) fumaca_em_duas "\$1"/);
      expect(bateria).toMatch(/\*\) rodar "\$1" ;;/);
      expect(bateria).toMatch(/rodar "\$1" "\$DIR\/partes\/\$1_1\.yaml" && rodar "\$1" "\$DIR\/partes\/\$1_2\.yaml"/);
    });

    it("a tentativa depois da queda do adb refaz as duas partes, com TAG nova", () => {
      expect(bateria).toMatch(/TAG=\$\(date \+%s \| tail -c 7\)\s+rodar_etapa "\$arquivo"/);
    });

    it("as partes ficam fora de avulsas/: a bateria acha a etapa por 00b_*", () => {
      expect(fs.readdirSync(path.join(ROOT, ".maestro/avulsas")).filter((f) => f.startsWith("00b_"))).toEqual(["00b_fumaca.yaml"]);
    });

    it("a 2a parte refaz da TAG os nomes do preparo e da loja de teste", () => {
      const loja = ler(".maestro/scripts/loja_aberta.js");
      const preparo = ler(".maestro/apoio/preparo.yaml");
      expect(loja).toContain('"Loja C" + TAG');
      expect(loja).toContain('"Prof" + TAG');
      expect(loja).toContain('"prop_c" + TAG + "@teste.com"');
      expect(preparo).toContain("'Cliente' + output.TAG");
      for (const nome of ["'Loja C' + output.TAG", "'Prof' + output.TAG", "'prop_c' + output.TAG + '@teste.com'", "'Cliente' + output.TAG"]) {
        expect(parte2).toContain(nome);
      }
    });

    it("a 2a parte busca os ids pela API", () => {
      const script = ler(".maestro/scripts/fumaca_retoma.js");
      expect(parte2).toContain("../scripts/fumaca_retoma.js");
      expect(script).toContain('"/professional/me"');
      expect(script).toContain("output.PROF_ID");
      expect(script).toContain("output.SERVICO_ID");
    });
  });

  it("usa só ids que o app tem", () => {
    const app = fontes("src");
    for (const id of ["primary-queue", "pendencia-pagar", "pix-ja-paguei", "pix-ok"]) {
      expect(etapa).toContain(`"${id}"`);
      expect(app).toContain(id);
    }
  });
});
