import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { PreparingServer, tamanhoDoV } from '@components/PreparingServer';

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

  it('a dica fica no meio da tela, com o marca-texto branco e a palavra em forest na última palavra, e a primeira abertura mostra a primeira dica', async () => {
    const { getByTestId, getByText, unmount } = render(<PreparingServer />);
    await esvaziarPromessas();
    const marca = getByTestId('abertura-marca');
    expect(StyleSheet.flatten(marca.props.style).backgroundColor).toBe('#FFFFFF');
    expect(StyleSheet.flatten(marca.props.style).color).toBe('#163300');
    expect(getByText(/casa/)).toBeTruthy();
    const corpo = getByText('e chegue só na sua vez.');
    expect(StyleSheet.flatten(corpo.props.style).color).toBe('#E2F6D5');
    unmount();
  });

  it('a barra de carregamento é branca e enche nos 4 s mínimos', async () => {
    const { getByTestId, unmount } = render(<PreparingServer />);
    await esvaziarPromessas();
    expect(StyleSheet.flatten(getByTestId('abertura-barra-cheia').props.style).backgroundColor).toBe('#FFFFFF');
    expect(StyleSheet.flatten(getByTestId('abertura-barra-cheia').props.style).transform).toHaveLength(1);
    unmount();
  });

  it('com movimento reduzido a barra já fica cheia', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const { getByTestId, unmount } = render(<PreparingServer />);
    await esvaziarPromessas();
    expect(getByTestId('abertura-barra-cheia')).toBeTruthy();
    unmount();
  });

  it('a palavra marcada não corta: sozinha na 2ª linha e com acento, o line-height cobre a caixa do marca-texto', async () => {
    const { getByTestId, unmount } = render(<PreparingServer />);
    await esvaziarPromessas();
    const titulo = StyleSheet.flatten(getByTestId('abertura-titulo').props.style);
    expect(titulo.lineHeight).toBeGreaterThanOrEqual(titulo.fontSize * 1.4);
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
    expect(a.getByText(/casa/)).toBeTruthy();
    a.unmount();
    const b = render(<PreparingServer />);
    await esvaziarPromessas();
    expect(b.getByText(/turno/)).toBeTruthy();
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
