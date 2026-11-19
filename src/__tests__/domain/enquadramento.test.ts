import { criarPartida, distancia, limitar, posicaoCentral, recorteDaPosicao, reposicionar, tamanhoCobrindo, toquesAtivos, ZOOM_MAX } from '@domain/foto/enquadramento';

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
  describe('zoom por pinça', () => {
    const tamanho = { largura: 200, altura: 100 }; // foto 400x200 num visor de 100
    const meio = { x: -50, y: 0, z: 1 };

    it('sem pinça nem arraste, a foto fica onde estava', () => {
      expect(reposicionar(meio, 1, 0, 0, tamanho, 100)).toEqual(meio);
    });

    it('ampliar 2x mantém o ponto do centro do visor no lugar', () => {
      const r = reposicionar(meio, 2, 0, 0, tamanho, 100);
      expect(r.z).toBe(2);
      // o centro do visor (50) apontava a x = 100 da foto a 1x; a 2x aponta a x = 200
      expect(r.x).toBe(-150);
      expect(r.y).toBe(-50);
    });

    it('o zoom vai de 1x a ZOOM_MAX', () => {
      expect(reposicionar(meio, 0.1, 0, 0, tamanho, 100).z).toBe(1);
      expect(reposicionar(meio, 99, 0, 0, tamanho, 100).z).toBe(ZOOM_MAX);
    });

    it('o visor segue coberto (arraste e zoom nunca deixam vão)', () => {
      const r = reposicionar({ x: 0, y: 0, z: 2 }, 1, 500, 500, tamanho, 100);
      expect(r.x).toBe(0);
      expect(r.y).toBe(0);
      const s = reposicionar({ x: 0, y: 0, z: 2 }, 1, -9999, -9999, tamanho, 100);
      expect(s.x).toBe(100 - 200 * 2);
      expect(s.y).toBe(100 - 100 * 2);
    });

    it('recorteDaPosicao com zoom: o quadrado encolhe e fica dentro da foto', () => {
      // foto 400x200, visor 100, zoom 2: o quadrado é de 100 px, no meio (x = -150, y = -50 em tela)
      expect(recorteDaPosicao({ x: -150, y: -50 }, 400, 200, 100, 2)).toEqual({ originX: 150, originY: 50, width: 100, height: 100 });
      const r = recorteDaPosicao({ x: -9999, y: -9999 }, 400, 200, 100, 4);
      expect(r.originX + r.width).toBeLessThanOrEqual(400);
      expect(r.originY + r.height).toBeLessThanOrEqual(200);
    });

    it('distancia: entre os dois dedos', () => {
      expect(distancia([{ pageX: 0, pageY: 0 }, { pageX: 3, pageY: 4 }])).toBe(5);
    });

    it('toquesAtivos: usa os toques do evento; com um só, lê o histórico do PanResponder', () => {
      const dois = [{ pageX: 1, pageY: 1 }, { pageX: 5, pageY: 5 }];
      expect(toquesAtivos({ nativeEvent: { touches: dois } })).toEqual(dois);
      const um = [{ pageX: 1, pageY: 1 }];
      const historico = {
        touchBank: [
          { touchActive: true, currentPageX: 1, currentPageY: 1 },
          { touchActive: true, currentPageX: 9, currentPageY: 9 },
          { touchActive: false, currentPageX: 0, currentPageY: 0 },
        ],
      };
      expect(toquesAtivos({ nativeEvent: { touches: um }, touchHistory: historico })).toEqual([
        { pageX: 1, pageY: 1 },
        { pageX: 9, pageY: 9 },
      ]);
      expect(toquesAtivos({ nativeEvent: { touches: um } })).toEqual(um);
      expect(toquesAtivos({})).toEqual([]);
    });
  });
  describe('criarPartida (gesture-handler)', () => {
    const tamanho = { largura: 200, altura: 100 };
    it('a partida é a posição de quando o 1º dedo encosta; pinça e arraste recalculam a partir dela', () => {
      const p = criarPartida();
      p.sincronizar({ x: -50, y: 0, z: 1 });
      p.comecar();
      p.pinca(2);
      expect(p.reposicionar(tamanho, 100)).toEqual({ x: -150, y: -50, z: 2 });
      p.sincronizar({ x: -150, y: -50, z: 2 }); // a tela já mostra o 2x; a partida não muda no meio do gesto
      p.arrastar(20, 10);
      expect(p.reposicionar(tamanho, 100)).toEqual({ x: -130, y: -40, z: 2 });
    });
    it('o 2º dedo não reinicia a partida; só o 1º gesto de novo, depois que todos terminam', () => {
      const p = criarPartida();
      p.sincronizar({ x: -50, y: 0, z: 1 });
      p.comecar();
      p.comecar();
      p.terminar();
      p.sincronizar({ x: 0, y: 0, z: 1 });
      p.comecar(); // ainda há 1 gesto ativo: a partida segue a de antes
      expect(p.reposicionar(tamanho, 100)).toEqual({ x: -50, y: 0, z: 1 });
      p.terminar();
      p.terminar();
      p.terminar();
      p.comecar(); // tudo terminou: nova partida
      expect(p.reposicionar(tamanho, 100)).toEqual({ x: 0, y: 0, z: 1 });
    });
  });
});
