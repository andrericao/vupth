import { Linking, StyleSheet } from 'react-native';
import { fireEvent, waitFor, within } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { FaixaBaixarApp, LARGURA_MINIMA_DA_FRASE } from '@components/FaixaBaixarApp';

// link-de-divulgacao (Andre, 05/10): na web, toda visita oferece baixar o app
// ou seguir na web. No app e no iPhone, nada.

let mockNoNavegador = true;
jest.mock('@utils/ehNavegador', () => ({ ehNavegador: () => mockNoNavegador }));
jest.mock('@services/api', () => ({ API_ENV: 'prod' }));
const mockCopiar = jest.fn().mockResolvedValue(true);
jest.mock('@utils/copiar', () => ({ copiarTexto: (t: string) => mockCopiar(t) }));

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8)';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)';

function comNavegador(userAgent: string) {
  const guardado = new Map<string, string>();
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent }, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => guardado.get(k) ?? null,
      setItem: (k: string, v: string) => guardado.set(k, v),
    },
    configurable: true,
  });
}

describe('FaixaBaixarApp', () => {
  beforeEach(() => {
    mockNoNavegador = true;
    comNavegador(ANDROID);
  });

  it('Abrir no app e Baixar levam o link da loja copiado', async () => {
    const pagina = 'https://app.vupth.com/loja/abc?profissional=p1';
    Object.defineProperty(globalThis, 'location', { value: { href: pagina }, configurable: true });
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const { getByTestId } = renderWithProviders(<FaixaBaixarApp apkNoAr />);
    fireEvent.press(getByTestId('abrir-no-app'));
    await waitFor(() => expect(abrir).toHaveBeenCalledWith(expect.stringContaining('intent://app.vupth.com/loja/abc?profissional=p1#Intent')));
    expect(mockCopiar).toHaveBeenCalledWith(pagina);
    abrir.mockRestore();
    Object.defineProperty(globalThis, 'location', { value: undefined, configurable: true });
  });

  it('na web, com o APK no ar: aparece, e Baixar abre o /baixar fixo', async () => {
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const { getByTestId } = renderWithProviders(<FaixaBaixarApp apkNoAr />);
    fireEvent.press(getByTestId('baixar-o-app'));
    await waitFor(() => expect(abrir).toHaveBeenCalledWith('https://app.vupth.com/baixar'));
    abrir.mockRestore();
  });

  it('Continuar na web fecha e nao volta na proxima visita', () => {
    const { getByTestId, queryByTestId, unmount } = renderWithProviders(<FaixaBaixarApp apkNoAr />);
    fireEvent.press(getByTestId('continuar-na-web'));
    expect(queryByTestId('faixa-baixar-app')).toBeNull();
    unmount();
    const outra = renderWithProviders(<FaixaBaixarApp apkNoAr />);
    expect(outra.queryByTestId('faixa-baixar-app')).toBeNull();
  });

  it('no iPhone, no app ou sem o APK no ar: nao aparece', () => {
    comNavegador(IPHONE);
    expect(renderWithProviders(<FaixaBaixarApp apkNoAr />).queryByTestId('faixa-baixar-app')).toBeNull();
    comNavegador(ANDROID);
    mockNoNavegador = false;
    expect(renderWithProviders(<FaixaBaixarApp apkNoAr />).queryByTestId('faixa-baixar-app')).toBeNull();
    mockNoNavegador = true;
    expect(renderWithProviders(<FaixaBaixarApp apkNoAr={false} />).queryByTestId('faixa-baixar-app')).toBeNull();
  });
});

// Em tela estreita a frase ficava espremida numa coluna de ~50 px ("O / VUPTH / é / melhor / no app."), porque dividia a
// linha com os botoes (`flex: 1`, base 0, nunca quebra). Agora a linha QUEBRA: a frase pede uma largura minima e os
// dois botoes andam juntos, e o grupo tambem quebra quando nem eles cabem lado a lado.
describe('FaixaBaixarApp em tela estreita', () => {
  beforeEach(() => {
    mockNoNavegador = true;
    comNavegador(ANDROID);
  });
  const estilo = (no: { props: { style?: unknown } }) => (StyleSheet.flatten(no.props.style as never) ?? {}) as Record<string, unknown>;

  it('a linha quebra e a frase pede uma largura minima em vez de dividir a linha com os botoes', () => {
    const { getByTestId, getByText } = renderWithProviders(<FaixaBaixarApp apkNoAr />);
    expect(estilo(getByTestId('faixa-baixar-app')).flexWrap).toBe('wrap');
    const frase = estilo(getByText('O VUPTH é melhor no app.'));
    expect(frase.flexBasis).toBe(LARGURA_MINIMA_DA_FRASE);
    expect(frase.flexGrow).toBe(1);
    expect(frase.flexShrink).toBe(1);
    // `flex: 1` (base 0) era o que nunca deixava a linha quebrar
    expect(frase.flex).toBeUndefined();
  });

  it('os dois botoes andam juntos num grupo que vai para a direita, encolhe e quebra quando nem eles cabem', () => {
    const { getByTestId } = renderWithProviders(<FaixaBaixarApp apkNoAr />);
    const grupo = getByTestId('faixa-baixar-app-botoes');
    expect(estilo(grupo)).toMatchObject({ flexWrap: 'wrap', flexShrink: 1, maxWidth: '100%', marginLeft: 'auto', justifyContent: 'flex-end' });
    expect(within(grupo).getByTestId('continuar-na-web')).toBeTruthy();
    expect(within(grupo).getByTestId('baixar-o-app')).toBeTruthy();
  });
});
