import fs from 'fs';
import path from 'path';
import { Linking, StyleSheet } from 'react-native';
import { fireEvent, waitFor, within } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { FaixaBaixarApp, LARGURA_MINIMA_DA_FRASE } from '@components/FaixaBaixarApp';

// link-de-divulgacao (Andre, 05/10): na web, toda visita oferece baixar o app
// ou fechar a faixa. No app e no iPhone, nada.

let mockNoNavegador = true;
jest.mock('@utils/ehNavegador', () => ({ ehNavegador: () => mockNoNavegador }));
jest.mock('@services/api', () => ({ API_ENV: 'prod' }));
const mockCopiar = jest.fn().mockResolvedValue(true);
jest.mock('@utils/copiar', () => ({ copiarTexto: (t: string) => mockCopiar(t) }));

const mockGravar = jest.fn();
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8)';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)';

function comNavegador(userAgent: string) {
  const guardado = new Map<string, string>();
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent }, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => guardado.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mockGravar(k, v);
        guardado.set(k, v);
      },
    },
    configurable: true,
  });
}

describe('FaixaBaixarApp', () => {
  beforeEach(() => {
    mockNoNavegador = true;
    mockGravar.mockClear();
    comNavegador(ANDROID);
  });

  it('Abrir no app e Baixar levam o link da loja copiado', async () => {
    const pagina = 'https://app.vupth.com/loja/abc?profissional=p1';
    Object.defineProperty(globalThis, 'location', { value: { href: pagina }, configurable: true });
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const { getByTestId } = renderWithProviders(<FaixaBaixarApp appNoAr />);
    fireEvent.press(getByTestId('abrir-no-app'));
    await waitFor(() => expect(abrir).toHaveBeenCalledWith(expect.stringContaining('intent://app.vupth.com/loja/abc?profissional=p1#Intent')));
    expect(mockCopiar).toHaveBeenCalledWith(pagina);
    abrir.mockRestore();
    Object.defineProperty(globalThis, 'location', { value: undefined, configurable: true });
  });

  it('mostra o selo da Play e leva à página do app na Google Play (faixa-baixar-app-play)', async () => {
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const { getByTestId, getByText } = renderWithProviders(<FaixaBaixarApp appNoAr />);
    expect(getByText('Baixar no Google Play')).toBeTruthy();
    expect(getByTestId('icone-da-play')).toBeTruthy();
    fireEvent.press(getByTestId('baixar-o-app'));
    await waitFor(() => expect(abrir).toHaveBeenCalledWith('https://play.google.com/store/apps/details?id=com.vupth.client'));
    abrir.mockRestore();
  });

  it('o ícone é o mesmo arquivo da apresentação do cliente', () => {
    const raiz = path.resolve(__dirname, '../../..');
    const ler = (f: string) => fs.readFileSync(path.join(raiz, f));
    expect(ler('src/assets/google-play-icone.png').equals(ler('site/public/clientes/assets/marca/google-play-icone.png'))).toBe(true);
  });

  it('o X fecha, sem gravar nada: ao recarregar a página, a faixa volta', () => {
    const { getByTestId, queryByTestId, unmount } = renderWithProviders(<FaixaBaixarApp appNoAr />);
    fireEvent.press(getByTestId('fechar-faixa-baixar-app'));
    expect(queryByTestId('faixa-baixar-app')).toBeNull();
    expect(mockGravar).not.toHaveBeenCalled();
    unmount();
    expect(renderWithProviders(<FaixaBaixarApp appNoAr />).getByTestId('faixa-baixar-app')).toBeTruthy();
  });

  it('quem fechou a faixa antiga ("1" no navegador) volta a vê-la', () => {
    globalThis.localStorage.setItem('vupth.faixaBaixarApp.fechada', '1');
    expect(renderWithProviders(<FaixaBaixarApp appNoAr />).getByTestId('faixa-baixar-app')).toBeTruthy();
  });

  it('no iPhone, no app ou sem o app no ar: nao aparece', () => {
    comNavegador(IPHONE);
    expect(renderWithProviders(<FaixaBaixarApp appNoAr />).queryByTestId('faixa-baixar-app')).toBeNull();
    comNavegador(ANDROID);
    mockNoNavegador = false;
    expect(renderWithProviders(<FaixaBaixarApp appNoAr />).queryByTestId('faixa-baixar-app')).toBeNull();
    mockNoNavegador = true;
    expect(renderWithProviders(<FaixaBaixarApp appNoAr={false} />).queryByTestId('faixa-baixar-app')).toBeNull();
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
    const { getByTestId, getByText } = renderWithProviders(<FaixaBaixarApp appNoAr />);
    expect(estilo(getByTestId('faixa-baixar-app')).flexWrap).toBe('wrap');
    const frase = estilo(getByText('O VUPTH é melhor no app.'));
    expect(frase.flexBasis).toBe(LARGURA_MINIMA_DA_FRASE);
    expect(frase.flexGrow).toBe(1);
    expect(frase.flexShrink).toBe(1);
    // `flex: 1` (base 0) era o que nunca deixava a linha quebrar
    expect(frase.flex).toBeUndefined();
  });

  it('os dois botoes andam juntos num grupo que vai para a direita, encolhe e quebra quando nem eles cabem', () => {
    const { getByTestId } = renderWithProviders(<FaixaBaixarApp appNoAr />);
    const grupo = getByTestId('faixa-baixar-app-botoes');
    expect(estilo(grupo)).toMatchObject({ flexWrap: 'wrap', flexShrink: 1, maxWidth: '100%', marginLeft: 'auto', justifyContent: 'flex-end' });
    expect(within(grupo).getByTestId('fechar-faixa-baixar-app')).toBeTruthy();
    expect(within(grupo).getByTestId('baixar-o-app')).toBeTruthy();
  });
});
