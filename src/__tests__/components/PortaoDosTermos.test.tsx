import { AppState, StyleSheet } from 'react-native';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { renderWithProviders } from '../utils/renderWithProviders';
import { PortaoDosTermos } from '@components/PortaoDosTermos';
import { leituraDosTermosService } from '@services/leituraDosTermosService';
import { useAuthStore } from '@stores/authStore';
import { MENSAGEM_FALHA_AO_REGISTRAR, MENSAGEM_VERSAO_VELHA, VERSAO_DOS_TERMOS } from '@domain/termos/leituraDosTermos';

// leitura-obrigatoria-dos-termos (CLI-25, DEC-324/325): a tela sem saída até o "Li".

jest.mock('expo-secure-store');
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ goBack: jest.fn(), canGoBack: () => false }) }));
jest.mock('@services/leituraDosTermosService', () => ({
  leituraDosTermosService: { buscar: jest.fn(), registrar: jest.fn() },
}));

const buscar = leituraDosTermosService.buscar as jest.Mock;
const registrar = leituraDosTermosService.registrar as jest.Mock;

let client: QueryClient;
function montar(sair = jest.fn()) {
  const tela = renderWithProviders(
    <QueryClientProvider client={client}>
      <PortaoDosTermos sair={sair} />
    </QueryClientProvider>,
  );
  return { ...tela, sair };
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  buscar.mockReset();
  registrar.mockReset();
  useAuthStore.setState({ isAuthenticated: true, accessToken: 'tok' });
});

afterEach(() => client.clear());

describe('PortaoDosTermos', () => {
  it('servidor exige a leitura: a tela dos termos cobre o app, sem voltar, com o motivo e o "Li"', async () => {
    buscar.mockResolvedValue({ version: VERSAO_DOS_TERMOS, required: true });
    const { findByTestId, getByText, queryByTestId } = montar();
    expect(await findByTestId('portao-dos-termos')).toBeTruthy();
    expect(getByText('Termos e Privacidade')).toBeTruthy();
    expect(getByText('Os Termos de Uso e a Privacidade mudaram. Leia para continuar usando o app.')).toBeTruthy();
    expect(queryByTestId('back-button')).toBeNull();
  });

  // botao-li-acima-da-barra (André, 13/12): o rodapé do "Li" respeita a área segura de baixo (a barra do Android).
  it('o rodapé com o "Li" fica acima da barra do Android (área segura)', async () => {
    buscar.mockResolvedValue({ version: VERSAO_DOS_TERMOS, required: true });
    const { findByTestId } = montar();
    const rodape = await findByTestId('portao-dos-termos-rodape');
    expect(StyleSheet.flatten(rodape.props.style).paddingBottom).toBe(16 + 34);
  });

  it('nada a ler (required false, ou o servidor sem a rota): não aparece', async () => {
    buscar.mockResolvedValue({ version: VERSAO_DOS_TERMOS, required: false });
    const { queryByTestId } = montar();
    await waitFor(() => expect(buscar).toHaveBeenCalled());
    expect(queryByTestId('portao-dos-termos')).toBeNull();
  });

  it('sem resposta (null, o 404): não aparece', async () => {
    buscar.mockResolvedValue(null);
    const { queryByTestId } = montar();
    await waitFor(() => expect(buscar).toHaveBeenCalled());
    expect(queryByTestId('portao-dos-termos')).toBeNull();
  });

  it('deslogado: nem pergunta ao servidor', () => {
    useAuthStore.setState({ isAuthenticated: false, accessToken: null });
    const { queryByTestId } = montar();
    expect(buscar).not.toHaveBeenCalled();
    expect(queryByTestId('portao-dos-termos')).toBeNull();
  });

  it('"Li" registra a versão do app e a tela sai', async () => {
    buscar.mockResolvedValueOnce({ version: VERSAO_DOS_TERMOS, required: true });
    buscar.mockResolvedValue({ version: VERSAO_DOS_TERMOS, required: false, read_at: '2026-12-12T20:00:00Z' });
    registrar.mockResolvedValue(undefined);
    const { findByTestId, queryByTestId } = montar();
    fireEvent.press(await findByTestId('portao-dos-termos-li'));
    await waitFor(() => expect(registrar).toHaveBeenCalledWith(VERSAO_DOS_TERMOS));
    await waitFor(() => expect(!!queryByTestId('portao-dos-termos')).toBe(false));
  });

  // espera-que-imprime-a-tela: na noite de 27/12 a tela ainda estava aberta na primeira checagem, e o teste caiu.
  it('"Li" com o servidor demorando a responder: a tela fica e depois sai', async () => {
    buscar.mockResolvedValueOnce({ version: VERSAO_DOS_TERMOS, required: true });
    buscar.mockImplementation(
      () => new Promise((r) => setTimeout(() => r({ version: VERSAO_DOS_TERMOS, required: false }), 200)),
    );
    registrar.mockResolvedValue(undefined);
    const { findByTestId, queryByTestId } = montar();
    fireEvent.press(await findByTestId('portao-dos-termos-li'));
    await waitFor(() => expect(registrar).toHaveBeenCalledWith(VERSAO_DOS_TERMOS));
    expect(!!queryByTestId('portao-dos-termos')).toBe(true);
    await waitFor(() => expect(!!queryByTestId('portao-dos-termos')).toBe(false));
  });

  it('o 409 de versão velha pede para fechar e abrir o app; a tela fica', async () => {
    buscar.mockResolvedValue({ version: '2027-01-01', required: true });
    registrar.mockRejectedValue({ response: { status: 409, data: { code: 'TERMS_VERSION_OUTDATED' } } });
    const { findByTestId, findByText } = montar();
    fireEvent.press(await findByTestId('portao-dos-termos-li'));
    expect(await findByText(MENSAGEM_VERSAO_VELHA)).toBeTruthy();
    expect(await findByTestId('portao-dos-termos')).toBeTruthy();
  });

  it('outra falha mostra o erro e deixa tentar de novo', async () => {
    buscar.mockResolvedValue({ version: VERSAO_DOS_TERMOS, required: true });
    registrar.mockRejectedValueOnce(new Error('rede'));
    const { findByTestId, findByText } = montar();
    fireEvent.press(await findByTestId('portao-dos-termos-li'));
    expect(await findByText(MENSAGEM_FALHA_AO_REGISTRAR)).toBeTruthy();
    registrar.mockResolvedValue(undefined);
    fireEvent.press(await findByTestId('portao-dos-termos-li'));
    await waitFor(() => expect(registrar).toHaveBeenCalledTimes(2));
  });

  it('o Voltar do Android fecha o app (sem saída para dentro)', async () => {
    buscar.mockResolvedValue({ version: VERSAO_DOS_TERMOS, required: true });
    const { UNSAFE_getByType, findByTestId, sair } = montar();
    await findByTestId('portao-dos-termos');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Modal } = require('react-native');
    act(() => UNSAFE_getByType(Modal).props.onRequestClose());
    expect(sair).toHaveBeenCalled();
  });

  it('volta ao app: pergunta de novo ao servidor', async () => {
    buscar.mockResolvedValue({ version: VERSAO_DOS_TERMOS, required: false });
    const ouvintes: ((e: string) => void)[] = [];
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, fn) => {
      ouvintes.push(fn as (e: string) => void);
      return { remove: jest.fn() } as never;
    });
    montar();
    await waitFor(() => expect(buscar).toHaveBeenCalledTimes(1));
    act(() => ouvintes.forEach((fn) => fn('background')));
    act(() => ouvintes.forEach((fn) => fn('active')));
    await waitFor(() => expect(buscar).toHaveBeenCalledTimes(2));
    spy.mockRestore();
  });
});
