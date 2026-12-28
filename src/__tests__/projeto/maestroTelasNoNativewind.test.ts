import fs from "fs";
import path from "path";

// nativewind-no-app-de-teste (DEC-454): a etapa 50 printa cada tela migrada no claro, no escuro e com a letra +4,
// antes (app da dev) e depois (app de teste com a branch), para o André comparar.
const ROOT = path.resolve(__dirname, "../../..");
const ler = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("Maestro 50 — telas no NativeWind", () => {
  const etapa = ler(".maestro/etapas/50_telas_no_nativewind.yaml");

  it("Recentes: os ids que a etapa usa existem na tela migrada", () => {
    const tela = ler("src/screens/Recentes.tsx");
    for (const id of ["recentes-faltas", "recentes-multas", "recentes-atividades"]) {
      expect(etapa).toContain(`id: "${id}"`);
      expect(tela).toContain(`testID="${id}"`);
    }
  });

  it("Alterar e-mail: os ids que a etapa usa existem na tela migrada", () => {
    const tela = ler("src/screens/EditEmail.tsx");
    // o "antes" roda no app da dev, sem ids novos: a etapa acha a tela pelo texto
    expect(etapa).toContain('visible: "E-mail atual"');
    expect(tela).toContain(">E-mail atual<");
    for (const nome of ["50_email_claro_", "50_email_escuro_", "50_email_letra4_"]) {
      expect(etapa).toContain(`NOME: "${nome}\${VERSAO_DA_TELA}"`);
    }
  });

  it("CPF, Alterar senha e Dados pessoais: três prints de cada, por textos que a tela tem", () => {
    const apoio = ler(".maestro/apoio/print_dado_cadastral.yaml");
    const lista = ler("src/screens/DadosCadastrais.tsx");
    for (const [linha, ve, arquivo, nome] of [
      ["CPF", "000.000.000-00", "EditCpf", "50_cpf_"],
      ["Senha", "Confirmar nova senha", "EditPassword", "50_senha_"],
      ["Dados pessoais", "Sobrenome", "EditProfile", "50_dados_"],
    ]) {
      expect(lista).toContain(`label="${linha}"`);
      expect(ler(`src/screens/${arquivo}.tsx`)).toContain(`placeholder="${ve}"`);
      expect(etapa.split(`VE: "${ve}"`)).toHaveLength(4);
      for (const tom of ["claro", "escuro", "letra4"]) {
        expect(etapa).toContain(`NOME: "${nome}${tom}_\${VERSAO_DA_TELA}"`);
      }
    }
    expect(apoio).toContain("visible: ${VE}");
  });

  it("Sistema: três prints, pelos ids da tela migrada", () => {
    const apoio = ler(".maestro/apoio/print_sistema.yaml");
    const tela = ler("src/screens/Sistema.tsx");
    for (const id of ["check-update", "version-line"]) {
      expect(apoio).toContain(`id: "${id}"`);
      expect(tela).toContain(`testID="${id}"`);
    }
    for (const nome of ["50_sistema_claro_", "50_sistema_escuro_", "50_sistema_letra4_"]) {
      expect(etapa).toContain(`NOME: "${nome}\${VERSAO_DA_TELA}"`);
    }
  });

  it("três prints por tela, com antes/depois no nome", () => {
    for (const nome of ["50_recentes_claro_", "50_recentes_escuro_", "50_recentes_letra4_"]) {
      expect(etapa).toContain(`NOME: "${nome}\${VERSAO_DA_TELA}"`);
    }
    expect(ler(".maestro/bateria.sh")).toContain('-e VERSAO_DA_TELA="${VERSAO_DA_TELA:-depois}"');
  });

  it("termina como começou: claro e letra Normal", () => {
    const fim = etapa.slice(etapa.lastIndexOf('PASSO: "0"'));
    expect(fim).toContain('TEMA: "claro"');
  });

  it("os apoios usam os ids da Aparência", () => {
    const aparencia = ler("src/screens/Aparencia.tsx");
    expect(ler(".maestro/apoio/escolher_tema.yaml")).toContain('id: "tema-${TEMA}"');
    expect(ler(".maestro/apoio/escolher_fonte.yaml")).toContain('id: "fonte-${PASSO}"');
    expect(aparencia).toContain("testID={`tema-${p}`}");
    expect(aparencia).toContain("testID={`fonte-${p}`}");
  });

  it("fica fora da bateria padrão (só roda a pedido, nas duas versões)", () => {
    expect(ler(".maestro/bateria.sh")).not.toMatch(/ETAPAS_PADRAO="[^"]*\b50\b/);
  });
});
