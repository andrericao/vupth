import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { MARCA_TEXTO, PreparingServer, RESPIRACAO, tamanhoDoV, temposDoMarcaTexto } from '@components/PreparingServer';
import { useTemaStore } from '@stores/temaStore';
import { coresDoTema, type Tema } from '@domain/tema';
import { contraste } from '@domain/contrast';

// abertura-dicas (21/11, DEC-232): V parado em cima, dica no meio com marca-texto, respiração B,
// mínimo de 4 s e sem animação com reduzir movimento.
// Os testes com `rerender` usam o `render` puro: o helper com providers troca a
// árvore inteira e o `getByTestId` já obtido fica apontando para um nó morto.

const esvaziarPromessas = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('PreparingServer', () => {
  // O contador da dica (a que abertura é esta) fica no armazenamento: cada teste começa na primeira dica.
  beforeEach(async () => {
    await AsyncStorage.clear();
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('mostra o V branco parado no fundo forest (o do splash, DEC-234), sem indicador e sem citar o servidor', () => {
    const { getByTestId, queryByTestId, queryByText, unmount } = renderWithProviders(<PreparingServer />);
    expect(getByTestId('abertura-v')).toBeTruthy();
    expect(StyleSheet.flatten(getByTestId('abertura').props.style).backgroundColor).toBe('#163300');
    expect(StyleSheet.flatten(getByTestId('abertura-v').props.style).tintColor).toBe('#FFFFFF');
    expect(queryByTestId('abertura-indicador')).toBeNull();
    expect(queryByText(/servidor/i)).toBeNull();
    unmount();
  });

  it('o V tem o tamanho do V do splash nativo', () => {
    // 460 de 1284 px no splash.png, com resizeMode "contain": 35,8% da largura.
    expect(tamanhoDoV(390, 844)).toEqual({ width: 140, height: 117 });
    expect(tamanhoDoV(412, 915).width).toBe(148);
    // Tela mais larga que 1284:2778 (tablet): a escala passa a ser a da altura.
    expect(tamanhoDoV(1000, 800).width).toBe(Math.round(460 * (800 / 2778)));
  });

  it('a frase fica no meio da tela e a primeira abertura mostra a primeira frase do André (DEC-240)', async () => {
    const { getByText, unmount } = render(<PreparingServer />);
    await esvaziarPromessas();
    expect(getByText(/vez/)).toBeTruthy();
    expect(getByText(/na loja, de onde estiver/)).toBeTruthy();
    unmount();
  });

  it('o marca-texto se desenha da esquerda para a direita (DEC-239): sem fundo no começo, peça a peça, inteiro aos 900 ms', async () => {
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const { getByTestId, unmount } = render(<PreparingServer />);
    await esvaziarPromessas();
    const fundo = (i: number) => StyleSheet.flatten(getByTestId(`abertura-marca-${i}`).props.style)?.backgroundColor;
    // "vez" no meio da frase: espaço + v + e + z + espaço = 5 peças. Antes dos 300 ms de atraso, nenhuma tem fundo.
    expect(fundo(0)).toBeUndefined();
    expect(fundo(4)).toBeUndefined();
    await act(async () => {
      jest.advanceTimersByTime(MARCA_TEXTO.atrasoMs + MARCA_TEXTO.duracaoMs / 2);
    });
    // No meio, só as primeiras têm fundo (a esquerda) e as últimas ainda não.
    expect(fundo(0)).toBe('#FFFFFF');
    expect(fundo(4)).toBeUndefined();
    await act(async () => {
      jest.advanceTimersByTime(MARCA_TEXTO.duracaoMs);
    });
    for (let i = 0; i < 5; i++) {
      expect(fundo(i)).toBe('#FFFFFF');
      expect(StyleSheet.flatten(getByTestId(`abertura-marca-${i}`).props.style).color).toBe('#163300');
    }
    unmount();
  });

  it('com o movimento reduzido o marca-texto já vem inteiro', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const { getByTestId, unmount } = render(<PreparingServer />);
    await esvaziarPromessas();
    await esvaziarPromessas();
    for (let i = 0; i < 5; i++) {
      expect(StyleSheet.flatten(getByTestId(`abertura-marca-${i}`).props.style).backgroundColor).toBe('#FFFFFF');
    }
    unmount();
  });

  it('as constantes do marca-texto: 600 ms de desenho e 300 ms de atraso; os tempos crescem em ease-out e a última peça fecha em 600', () => {
    expect(MARCA_TEXTO).toEqual({ duracaoMs: 600, atrasoMs: 300 });
    const t = temposDoMarcaTexto(6);
    expect(t).toHaveLength(6);
    expect(t[5]).toBe(600);
    expect([...t].sort((x, y) => x - y)).toEqual(t);
    // ease-out: as primeiras peças entram mais rápido que as últimas (passo cada vez maior entre elas).
    expect(t[1] - t[0]).toBeLessThan(t[5] - t[4]);
    expect(temposDoMarcaTexto(1)).toEqual([600]);
  });

  it('não há barra de carregamento (DEC-237): só o V, a dica e o 4 s mínimo', async () => {
    const { queryByTestId, getByTestId, unmount } = render(<PreparingServer />);
    await esvaziarPromessas();
    expect(queryByTestId('abertura-barra')).toBeNull();
    expect(queryByTestId('abertura-barra-cheia')).toBeNull();
    expect(getByTestId('abertura-dica')).toBeTruthy();
    unmount();
  });

  it('a palavra marcada não corta: sozinha na 2ª linha e com acento, o line-height cobre a caixa do marca-texto', async () => {
    const { getByTestId, unmount } = render(<PreparingServer />);
    await esvaziarPromessas();
    const titulo = StyleSheet.flatten(getByTestId('abertura-titulo').props.style);
    expect(titulo.lineHeight).toBeGreaterThanOrEqual(titulo.fontSize * 1.4);
    unmount();
  });

  it('a respiração ANIMA com o movimento reduzido desligado: o laço começa, em ciclo de 3,6 s, e a dica vai a 1,04 e 80% (DEC-238)', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const laco = jest.spyOn(Animated, 'loop');
    const timing = jest.spyOn(Animated, 'timing');
    const { getByTestId, unmount } = render(<PreparingServer />);
    await esvaziarPromessas();
    expect(laco).toHaveBeenCalledTimes(1);
    // Meia volta = metade do ciclo, indo e voltando (ease in-out), com driver nativo.
    const meias = timing.mock.calls.map((c) => c[1]).filter((c) => c.duration === RESPIRACAO.cicloMs / 2);
    expect(meias.map((c) => c.toValue)).toEqual([1, 0]);
    meias.forEach((c) => expect(c.useNativeDriver).toBe(true));
    // Os valores do pico são os da respiração (e não 1,025 / 90%, que ninguém via).
    expect(RESPIRACAO).toEqual({ cicloMs: 3600, escalaMaxima: 1.04, opacidadeMinima: 0.8 });
    expect(getByTestId('abertura-dica')).toBeTruthy();
    unmount();
  });

  it('com o movimento reduzido ligado a dica não respira: o laço nem começa', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const laco = jest.spyOn(Animated, 'loop');
    const { unmount } = render(<PreparingServer />);
    await esvaziarPromessas();
    expect(laco).not.toHaveBeenCalled();
    unmount();
  });

  it('a respiração não reinicia a cada troca de dica: o laço é um só por abertura', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const laco = jest.spyOn(Animated, 'loop');
    const { rerender, unmount } = render(<PreparingServer />);
    await esvaziarPromessas();
    rerender(<PreparingServer pronto />);
    await esvaziarPromessas();
    expect(laco).toHaveBeenCalledTimes(1);
    unmount();
  });

  it('a dica respira (variação B): escala e opacidade animadas', async () => {
    const { getByTestId, unmount } = render(<PreparingServer />);
    await esvaziarPromessas();
    const estilo = StyleSheet.flatten(getByTestId('abertura-dica').props.style);
    expect(estilo.opacity).toBeDefined();
    expect(estilo.transform).toHaveLength(1);
    expect(() => unmount()).not.toThrow();
  });

  it('a cada abertura a dica seguinte (a troca de dicas)', async () => {
    const a = render(<PreparingServer />);
    await esvaziarPromessas();
    expect(a.getByText(/vez/)).toBeTruthy();
    a.unmount();
    const b = render(<PreparingServer />);
    await esvaziarPromessas();
    expect(b.getByText(/vida/)).toBeTruthy();
    b.unmount();
  });

  it('mínimo de 4 s: pronto antes disso não tira a tela; aos 4 s ela sai (vale o maior dos dois tempos)', async () => {
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const onSaiu = jest.fn();
    const { getByTestId, rerender } = render(<PreparingServer onSaiu={onSaiu} />);
    rerender(<PreparingServer pronto onSaiu={onSaiu} />);
    await esvaziarPromessas();
    await act(async () => {
      jest.advanceTimersByTime(3900);
    });
    expect(StyleSheet.flatten(getByTestId('abertura').props.style).pointerEvents).toBe('auto');
    expect(onSaiu).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(100);
    });
    // O efeito da saída consulta o movimento reduzido (promessa do módulo mockado, que anda com o relógio falso).
    await esvaziarPromessas();
    await act(async () => {
      jest.advanceTimersByTime(10);
    });
    expect(StyleSheet.flatten(getByTestId('abertura').props.style).pointerEvents).toBe('none');
    await act(async () => {
      jest.advanceTimersByTime(600);
    });
    expect(onSaiu).toHaveBeenCalledTimes(1);
  });

  it('passados os 4 s, o que falta é o pronto: a tela espera o servidor', async () => {
    jest.useFakeTimers();
    const onSaiu = jest.fn();
    const { rerender } = render(<PreparingServer onSaiu={onSaiu} />);
    await act(async () => {
      jest.advanceTimersByTime(8000);
    });
    expect(onSaiu).not.toHaveBeenCalled();
    rerender(<PreparingServer pronto onSaiu={onSaiu} />);
    await esvaziarPromessas();
    await act(async () => {
      jest.advanceTimersByTime(600);
    });
    expect(onSaiu).toHaveBeenCalledTimes(1);
  });

  it('com movimento reduzido: sem respiração e a saída é imediata depois dos 4 s', async () => {
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const onSaiu = jest.fn();
    const { rerender } = render(<PreparingServer onSaiu={onSaiu} />);
    rerender(<PreparingServer pronto onSaiu={onSaiu} />);
    await esvaziarPromessas();
    expect(onSaiu).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(4000);
    });
    await esvaziarPromessas();
    expect(onSaiu).toHaveBeenCalledTimes(1);
  });

  it('sai da tela antes de pronto: não avisa ninguém', async () => {
    jest.useFakeTimers();
    const onSaiu = jest.fn();
    const { unmount, rerender } = render(<PreparingServer onSaiu={onSaiu} />);
    unmount();
    rerender(<PreparingServer pronto onSaiu={onSaiu} />);
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    await esvaziarPromessas();
    expect(onSaiu).not.toHaveBeenCalled();
  });
});

// A abertura e forest nos dois temas (o splash nativo). O V, o titulo e o marca-texto tinham `background` do tema, que no
// escuro e #0E0E0E: quase pretos sobre o forest (1,39:1). Aqui cada tema le a cor RESOLVIDA e mede o contraste.
describe.each(['claro', 'escuro'] as Tema[])('PreparingServer no tema %s', (tema) => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useTemaStore.setState({ preferencia: tema });
  });
  afterEach(() => {
    useTemaStore.setState({ preferencia: 'automatico' });
    jest.restoreAllMocks();
  });

  it('V, titulo e marca-texto sao brancos sobre o forest do splash, a 4,5:1 ou mais', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const forest = coresDoTema(tema).forest;
    const branco = coresDoTema('claro').background;
    const { getByTestId, unmount } = render(<PreparingServer />);
    await esvaziarPromessas();
    await esvaziarPromessas();
    const estilo = (id: string) => StyleSheet.flatten(getByTestId(id).props.style);
    expect(estilo('abertura').backgroundColor).toBe(forest);
    expect(estilo('abertura-v').tintColor).toBe(branco);
    expect(estilo('abertura-titulo').color).toBe(branco);
    expect(estilo('abertura-marca-0').backgroundColor).toBe(branco);
    expect(estilo('abertura-marca-0').color).toBe(forest);
    expect(contraste(branco, forest)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(forest, branco)).toBeGreaterThanOrEqual(4.5);
    unmount();
  });
});
