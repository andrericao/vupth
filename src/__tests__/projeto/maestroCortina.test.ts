import fs from 'fs';
import path from 'path';

// maestro-cortina-nao-fecha (André, 15/11): o Voltar não fechou a cortina de notificações na bateria 2026-11-15_094328
// e o celular ficou travado nela (13 e 14 pararam no P0). O subfluxo agora arrasta para cima e, se ainda ficar, usa o Início.
const RAIZ = path.resolve(__dirname, '../../..');
const cortina = fs.readFileSync(path.join(RAIZ, '.maestro/apoio/fechar_cortina.yaml'), 'utf8');

describe('fechar_cortina — a cortina não pode travar o celular', () => {
  it('tenta o Voltar, depois arrasta de baixo para cima e por fim o Início', () => {
    const voltar = cortina.indexOf('pressKey: Back');
    const arrastar = cortina.indexOf('- swipe:');
    const inicio = cortina.indexOf('pressKey: Home');
    expect(voltar).toBeGreaterThan(-1);
    expect(arrastar).toBeGreaterThan(voltar);
    expect(inicio).toBeGreaterThan(arrastar);
  });

  it('só age com a cortina à vista (pelos botões dela ou pelos ids do systemui)', () => {
    expect(cortina).toMatch(/Clear all\|Manage/);
    expect(cortina).toMatch(/notification_stack_scroller/);
    // o arrasto e o Início ficam dentro de runFlow "when visible", nunca soltos (fora da cortina, o arrasto vai ao app)
    expect(cortina.match(/when:\n\s+visible:/g)?.length).toBeGreaterThanOrEqual(4);
  });
});
