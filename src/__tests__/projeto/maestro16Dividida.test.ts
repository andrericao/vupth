import fs from 'fs';
import path from 'path';

// maestro-16-dividida (15/11, DEC-209): a 16 inteira durava 12 a 25 min e o emulador sobrecarregado derrubou o driver
// ou o adb no meio (4 rodadas, 4 passos diferentes). Feedback e Endereços ficam na 16; Senha e E-mail vão para a 16b.
const RAIZ = path.resolve(__dirname, '../../..');
const ler = (rel: string) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

describe('Maestro 16 dividida em 16 e 16b', () => {
  const dezesseis = ler('.maestro/etapas/16_conta.yaml');
  const dezesseisB = ler('.maestro/etapas/16b_senha_e_email.yaml');

  it('a 16 fica com Feedback e Endereços, sem Senha nem E-mail', () => {
    expect(dezesseis).toContain('16.0N · volta ao Perfil');
    expect(dezesseis).not.toContain('16.0O · toca em Senha');
    expect(dezesseis).not.toContain('16.15 · espera E-mail atualizado!');
  });

  it('a 16b tem Senha e E-mail, de ponta a ponta, e abre o submenu antes', () => {
    expect(dezesseisB).toContain('16.0O · toca em Senha');
    expect(dezesseisB).toContain('16.15 · espera E-mail atualizado!');
    expect(dezesseisB.indexOf('16b.03 · toca em Dados cadastrais')).toBeLessThan(dezesseisB.indexOf('16.0O · toca em Senha'));
  });

  it('a 16b é uma avulsa com conta própria e entra na bateria logo depois da 16', () => {
    const avulsa = ler('.maestro/avulsas/16b_senha_e_email.yaml');
    expect(avulsa).toContain('ETAPA: "16b"');
    expect(avulsa).toContain('CONTA: "1"');
    expect(avulsa).toContain('../etapas/16b_senha_e_email.yaml');
    expect(ler('.maestro/bateria.sh')).toMatch(/ETAPAS_PADRAO="[^"]* 16 16b 17 /);
  });
});
