import fs from 'fs';
import path from 'path';

// maestro-16-dividida (15/11, DEC-209): a 16 inteira durava 12 a 25 min e o emulador sobrecarregado derrubou o driver
// ou o adb no meio (4 rodadas, 4 passos diferentes). Feedback e Endereços ficam na 16; Senha e E-mail vão para a 16b.
const RAIZ = path.resolve(__dirname, '../../..');
const ler = (rel: string) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

describe('Maestro 16 dividida em 16, 16b e 16c', () => {
  const dezesseis = ler('.maestro/etapas/16_conta.yaml');
  const dezesseisB = ler('.maestro/etapas/16b_senha_e_email.yaml');
  const dezesseisC = ler('.maestro/etapas/16c_enderecos.yaml');

  it('a 16 fica só com o Feedback: sem Endereços, Senha nem E-mail', () => {
    expect(dezesseis).toContain('16.00e · a caixa fechou');
    expect(dezesseis).not.toContain('16.01a · toca em Dados cadastrais');
    expect(dezesseis).not.toContain('16.0O · toca em Senha');
    expect(dezesseis).not.toContain('16.15 · espera E-mail atualizado!');
  });

  it('a 16c tem os Endereços (Perfil → Dados cadastrais → ... → volta ao Perfil)', () => {
    expect(dezesseisC.indexOf('16c.01 · toca em Perfil')).toBeLessThan(dezesseisC.indexOf('16.01a · toca em Dados cadastrais'));
    expect(dezesseisC).toContain('16.0M · o endereço aparece na lista');
    expect(dezesseisC).toContain('16.0N · volta ao Perfil');
    expect(dezesseisC).not.toContain('16.0O · toca em Senha');
  });

  it('a 16b tem Senha e E-mail, de ponta a ponta, e abre o submenu antes', () => {
    expect(dezesseisB).toContain('16.0O · toca em Senha');
    expect(dezesseisB).toContain('16.15 · espera E-mail atualizado!');
    expect(dezesseisB.indexOf('16b.03 · toca em Dados cadastrais')).toBeLessThan(dezesseisB.indexOf('16.0O · toca em Senha'));
  });

  it('a 16b e a 16c são avulsas com conta própria e entram na bateria logo depois da 16', () => {
    for (const [id, etapa] of [['16b', '16b_senha_e_email'], ['16c', '16c_enderecos']]) {
      const avulsa = ler(`.maestro/avulsas/${etapa}.yaml`);
      expect(avulsa).toContain(`ETAPA: "${id}"`);
      expect(avulsa).toContain('CONTA: "1"');
      expect(avulsa).toContain(`../etapas/${etapa}.yaml`);
    }
    expect(ler('.maestro/bateria.sh')).toMatch(/ETAPAS_PADRAO="[^"]* 16 16b 16c 17 /);
  });
});
