import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { act, fireEvent } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { ESCALA_MINIMA, TextoQueCabe, escalaQueCabe } from '@components/TextoQueCabe';

jest.mock('expo-secure-store');
let mockNoNavegador = false;
jest.mock('@utils/ehNavegador', () => ({ ehNavegador: () => mockNoNavegador }));

// O card verde da Home mostrava "Calculand" / "o..." em tela estreita: o texto grande quebrava no meio da palavra.
// No aparelho o RN encolhe sozinho (adjustsFontSizeToFit); o react-native-web 0.21 ignora essa prop, entao a web mede
// um texto fantasma e escala a fonte. Aqui as duas plataformas.

jest.setTimeout(60000);

const medida = (width: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width, height: 46 } } });

describe('escalaQueCabe', () => {
  it('ja cabe, ou ainda nao foi medido: tamanho cheio', () => {
    expect(escalaQueCabe(300, 250)).toBe(1);
    expect(escalaQueCabe(300, 300)).toBe(1);
    expect(escalaQueCabe(0, 250)).toBe(1);
    expect(escalaQueCabe(300, 0)).toBe(1);
    expect(escalaQueCabe(NaN, 250)).toBe(1);
  });

  it('nao cabe: a razao entre o que sobra e o que o texto pede, arredondada para BAIXO em centesimos', () => {
    expect(escalaQueCabe(250, 320)).toBe(0.78); // 0,78125
    expect(escalaQueCabe(200, 300)).toBe(0.66); // 0,6666
    expect(escalaQueCabe(299, 300)).toBe(0.99);
  });

  it('nunca passa do piso: abaixo dele o texto fica pequeno demais', () => {
    expect(escalaQueCabe(100, 1000)).toBe(ESCALA_MINIMA);
    expect(escalaQueCabe(100, 1000, 0.7)).toBe(0.7);
  });
});

describe('TextoQueCabe no aparelho', () => {
  it('uma linha que o React Native encolhe sozinho, ate a metade', () => {
    const { getByText } = renderWithProviders(
      <TextoQueCabe fontSize={46} lineHeight={46} fontFamily="$display">
        Calculando...
      </TextoQueCabe>,
    );
    const texto = getByText('Calculando...');
    expect(texto.props.numberOfLines).toBe(1);
    expect(texto.props.adjustsFontSizeToFit).toBe(true);
    expect(texto.props.minimumFontScale).toBe(ESCALA_MINIMA);
    expect(StyleSheet.flatten(texto.props.style).fontSize).toBe(46);
  });
});

describe('TextoQueCabe na web', () => {
  beforeEach(() => {
    mockNoNavegador = true;
  });
  afterEach(() => {
    mockNoNavegador = false;
  });

  function montar(texto = 'Calculando...') {
    const tela = renderWithProviders(
      <TextoQueCabe fontSize={46} lineHeight={46} fontFamily="$display" testID="grande">
        {texto}
      </TextoQueCabe>,
    );
    // o fantasma esta fora do leitor de tela de proposito, entao a busca padrao o ignora
    const [fantasma, verdadeiro] = tela.getAllByText(texto, { includeHiddenElements: true });
    return { ...tela, fantasma, verdadeiro };
  }
  const estiloDe = (no: { props: { style?: unknown } }) => (StyleSheet.flatten(no.props.style as never) ?? {}) as { fontSize?: number; lineHeight?: number };
  const tamanho = (no: { props: { style?: unknown } }) => estiloDe(no).fontSize;
  const entrelinha = (no: { props: { style?: unknown } }) => estiloDe(no).lineHeight;

  it('mede um texto fantasma: invisivel, sem quebra, fora do leitor de tela e sem o testID do texto de verdade', () => {
    const { fantasma, verdadeiro, getAllByTestId } = montar();
    const estilo = StyleSheet.flatten(fantasma.props.style) as Record<string, unknown>;
    expect(estilo.opacity).toBe(0);
    expect(estilo.position).toBe('absolute');
    expect(estilo.whiteSpace).toBe('nowrap');
    expect(fantasma.props.accessibilityElementsHidden).toBe(true);
    expect(fantasma.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(fantasma.props.testID).toBeUndefined();
    expect(getAllByTestId('grande')).toHaveLength(1);
    expect(verdadeiro.props.testID).toBe('grande');
    expect(verdadeiro.props.numberOfLines).toBe(1);
  });

  it('cabe: o texto fica no tamanho cheio', () => {
    const { fantasma, verdadeiro } = montar();
    fireEvent(verdadeiro, 'layout', medida(300));
    fireEvent(fantasma, 'layout', medida(250));
    expect(tamanho(verdadeiro)).toBe(46);
    expect(entrelinha(verdadeiro)).toBe(46);
  });

  it('nao cabe: a fonte e a entrelinha encolhem na mesma razao, em vez de quebrar a palavra', () => {
    const { fantasma, verdadeiro } = montar();
    fireEvent(verdadeiro, 'layout', medida(250));
    fireEvent(fantasma, 'layout', medida(320));
    expect(tamanho(verdadeiro)).toBe(35); // 46 x 0,78
    expect(entrelinha(verdadeiro)).toBe(36);
    expect(verdadeiro.props.numberOfLines).toBe(1);
  });

  it('tela muito estreita: para na metade, e o texto passa a ser cortado em vez de ficar minusculo', () => {
    const { fantasma, verdadeiro } = montar();
    fireEvent(verdadeiro, 'layout', medida(100));
    fireEvent(fantasma, 'layout', medida(1000));
    expect(tamanho(verdadeiro)).toBe(23);
  });

  it('o texto muda (outro numero, outra palavra) e a medida acompanha', () => {
    // Sem `rerender`: o do helper troca a arvore inteira e o no ja obtido fica morto.
    let trocar: (texto: string) => void = () => undefined;
    function Troca() {
      const [texto, setTexto] = useState('Calculando...');
      trocar = setTexto;
      return (
        <TextoQueCabe fontSize={46} lineHeight={46} fontFamily="$display" testID="grande">
          {texto}
        </TextoQueCabe>
      );
    }
    const tela = renderWithProviders(<Troca />);
    const [fantasma, verdadeiro] = tela.getAllByText('Calculando...', { includeHiddenElements: true });
    fireEvent(verdadeiro, 'layout', medida(250));
    fireEvent(fantasma, 'layout', medida(320));
    expect(tamanho(verdadeiro)).toBe(35);
    act(() => trocar('25 min'));
    const [fantasma2] = tela.getAllByText('25 min', { includeHiddenElements: true });
    fireEvent(fantasma2, 'layout', medida(150));
    expect(tamanho(tela.getByTestId('grande'))).toBe(46);
  });
});
