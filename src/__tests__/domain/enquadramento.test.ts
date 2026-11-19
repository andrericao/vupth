import { limitar, posicaoCentral, recorteDaPosicao, tamanhoCobrindo } from '@domain/foto/enquadramento';

// foto-de-perfil (CLI-2): a conta do "Ajuste a foto" — a foto cobre o visor, a pessoa arrasta, o recorte sai em pixels da original.
describe('enquadramento da foto', () => {
  it('tamanhoCobrindo: o lado menor da foto vira o lado do visor', () => {
    expect(tamanhoCobrindo(400, 200, 100)).toEqual({ largura: 200, altura: 100 });
    expect(tamanhoCobrindo(200, 400, 100)).toEqual({ largura: 100, altura: 200 });
    expect(tamanhoCobrindo(300, 300, 150)).toEqual({ largura: 150, altura: 150 });
  });

  it('posicaoCentral: a foto no meio do visor', () => {
    expect(posicaoCentral({ largura: 200, altura: 100 }, 100)).toEqual({ x: -50, y: 0 });
  });

  it('limitar: o visor fica sempre coberto', () => {
    const t = { largura: 200, altura: 100 };
    expect(limitar({ x: 30, y: 10 }, t, 100)).toEqual({ x: 0, y: 0 });
    expect(limitar({ x: -500, y: -40 }, t, 100)).toEqual({ x: -100, y: 0 });
    expect(limitar({ x: -20, y: 0 }, t, 100)).toEqual({ x: -20, y: 0 });
  });

  it('recorteDaPosicao: o quadrado em pixels da original', () => {
    // foto 400x200 num visor de 100: escala 0,5; no meio (x = -50) o recorte é o quadrado do centro (100..300).
    expect(recorteDaPosicao({ x: -50, y: 0 }, 400, 200, 100)).toEqual({ originX: 100, originY: 0, width: 200, height: 200 });
    // arrastada ao canto esquerdo
    expect(recorteDaPosicao({ x: 0, y: 0 }, 400, 200, 100)).toEqual({ originX: 0, originY: 0, width: 200, height: 200 });
    // arrastada ao canto direito
    expect(recorteDaPosicao({ x: -100, y: 0 }, 400, 200, 100)).toEqual({ originX: 200, originY: 0, width: 200, height: 200 });
  });

  it('recorteDaPosicao nunca sai da foto (posição fora do limite)', () => {
    const r = recorteDaPosicao({ x: -999, y: 50 }, 400, 200, 100);
    expect(r.originX + r.width).toBeLessThanOrEqual(400);
    expect(r.originY).toBeGreaterThanOrEqual(0);
  });
});
