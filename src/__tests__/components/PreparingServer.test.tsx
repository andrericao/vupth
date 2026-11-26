import { AccessibilityInfo, StyleSheet } from 'react-native';
import { act, render } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { coresDoTema } from '@domain/tema';
import { CHEGADA, LAYOUT_DA_ABERTURA, MINIMO_MS, PreparingServer, tamanhoDoV } from '@components/PreparingServer';

const esvaziar = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

// A abertura e so a marca: o V chega com rastro e o nome entra. As mensagens
// saem daqui e ficam no onboarding (decisao de 26/11).
describe('PreparingServer', () => {
  const cores = coresDoTema('claro');

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('abrindo: o V e o nome, sem dica, sem spinner e sem citar o servidor', () => {
    const { getByTestId, queryByTestId, queryByText } = renderWithProviders(<PreparingServer />);
    expect(getByTestId('abertura-v-pulsando').props.accessibilityLabel).toBe('Vupth, abrindo');
    expect(getByTestId('abertura-nome')).toHaveTextContent('vupth');
    expect(queryByTestId('abertura-dica')).toBeNull();
    expect(queryByTestId('abertura-dica-titulo')).toBeNull();
    expect(queryByTestId('abertura-barra')).toBeNull();
    expect(queryByText(/servidor/i)).toBeNull();
  });

  it('o V tem o tamanho do V do splash, ja espelhado e inclinado', () => {
    const glifo = 460 * (352 / 306);
    expect(tamanhoDoV(1284, 2778)).toEqual({ width: Math.round(glifo), height: Math.round(glifo * (256 / 352)) });
    expect(tamanhoDoV(412, 915).width / 412).toBeGreaterThan(0.3);
  });

  it('o bloco de marca centra V + nome, com o nome inclinado', () => {
    const { getByTestId } = renderWithProviders(<PreparingServer />);
    const v = StyleSheet.flatten(getByTestId('abertura-v-pulsando').props.style);
    expect(v.position).toBeUndefined();
    expect(v.width).toBeGreaterThan(100);
    expect(StyleSheet.flatten(getByTestId('abertura-nome').props.style)).toMatchObject({
      fontFamily: LAYOUT_DA_ABERTURA.fonteDoNome,
      color: cores.textPrimary,
    });
    const inclinado = StyleSheet.flatten(getByTestId('abertura-nome-inclinado').props.style) as {
      transform: { skewX?: string }[];
    };
    expect(inclinado.transform.some((t) => t.skewX === '-10deg')).toBe(true);
    expect(StyleSheet.flatten(getByTestId('abertura').props.style).justifyContent).toBe('center');
  });

  it('a chegada: o V entra da esquerda deixando rastro, e o nome entra depois', () => {
    expect(CHEGADA).toEqual({ distancia: 170, duracaoMs: 560, rastro: 3, espacoDoRastro: 26, nomeAtrasoMs: 340, nomeDuracaoMs: 380 });
  });

  it('com movimento reduzido o V ja esta no lugar final e o nome inteiro', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const { getByTestId } = renderWithProviders(<PreparingServer />);
    await esvaziar();
    const estilo = StyleSheet.flatten(getByTestId('abertura-v-pulsando').props.style) as {
      transform: { translateX: number }[];
    };
    expect(estilo.transform[0].translateX).toBe(0);
    expect(StyleSheet.flatten(getByTestId('abertura-nome-inclinado').props.style).opacity).toBe(1);
  });

  it('fundo e V usam os tokens do tema', () => {
    const { getByTestId } = renderWithProviders(<PreparingServer />);
    expect(StyleSheet.flatten(getByTestId('abertura').props.style).backgroundColor).toBe(cores.background);
    expect(StyleSheet.flatten(getByTestId('abertura-v-pulsando').props.style).tintColor).toBe(cores.textPrimary);
  });

  it('o minimo e 1,3 s: pronto antes nao sai; depois do minimo, sai', async () => {
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const onSaiu = jest.fn();
    render(<PreparingServer pronto onSaiu={onSaiu} />);
    await esvaziar();
    await act(async () => {
      jest.advanceTimersByTime(MINIMO_MS - 100);
    });
    expect(onSaiu).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(100);
    });
    await esvaziar();
    await act(async () => {
      jest.advanceTimersByTime(10);
    });
    expect(onSaiu).toHaveBeenCalledTimes(1);
  });
});
