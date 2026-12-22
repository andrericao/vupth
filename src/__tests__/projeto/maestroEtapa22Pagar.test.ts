import fs from "fs";
import path from "path";

// modal-mostra-pix-do-profissional (DEC-438): o profissional da 22 tem chave Pix, e o modal mostra a chave e o "Copiar Pix".
const yaml = fs.readFileSync(path.resolve(__dirname, "../../../.maestro/etapas/22_conjunta_finalizar_e_avaliar.yaml"), "utf8");

describe("Maestro 22 — o modal de pagar", () => {
  it("o Já paguei fica a vista", () => {
    expect(yaml).toContain('id: "pix-ja-paguei"');
  });

  it("a avulsa cadastra a chave fictícia, e a etapa confere a chave e copia o Pix", () => {
    const avulsa = fs.readFileSync(path.resolve(__dirname, "../../../.maestro/avulsas/22_conjunta_finalizar_e_avaliar.yaml"), "utf8");
    expect(avulsa).toContain('CHAVE_PIX: "(11) 11111-1111"');
    expect(yaml).toMatch(/- assertVisible:\n\s+id: "pix-chave"/);
    expect(yaml).toMatch(/- tapOn:\n\s+id: "pix-copiar"[\s\S]*visible: "Copiado"/);
  });
});

// avaliar-agora-nao-encostado-na-borda (CLI-21, DEC-184): o print do modal de avaliar vem do Maestro.
describe("Maestro 22 — print do Agora não no modal de avaliar", () => {
  it("depois de abrir o Avaliar, espera o Agora não e tira o print para o André", () => {
    const abriu = yaml.indexOf('label: "22.0A · toca em Avaliar atendimento"');
    const agora = yaml.indexOf('visible: "Agora não"', abriu);
    const print = yaml.indexOf("../apoio/para_o_andre.yaml", agora);
    expect(abriu).toBeGreaterThan(-1);
    expect(agora).toBeGreaterThan(abriu);
    expect(print).toBeGreaterThan(agora);
    expect(yaml.indexOf('NOME: "22_avaliar_agora_nao"', print)).toBeGreaterThan(print);
    // e o print sai antes de dar as estrelas, com o modal ainda inteiro
    expect(yaml.indexOf('id: "star-5"', abriu)).toBeGreaterThan(print);
  });

  it("o Agora não existe no modal de avaliar", () => {
    const modal = fs.readFileSync(path.resolve(__dirname, "../../../src/components/RatingModal.tsx"), "utf8");
    expect(modal).toContain('title="Agora não"');
  });
});
