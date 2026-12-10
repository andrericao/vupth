import { AppState } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';

import { DESTINO_DO_RECIBO, DESTINO_DOS_AVISOS, tratarAvisoAoVivo, useAvisosAoVivo } from '@hooks/useAvisosAoVivo';
import { assinar, publicar } from '@services/stompCompartilhado';
import { mostrarAvisoComAppAberto } from '@utils/avisoComAppAberto';
import { useAuthStore } from '@stores/authStore';

jest.mock('expo-secure-store');
jest.mock('@services/stompCompartilhado', () => ({ assinar: jest.fn(), publicar: jest.fn() }));
jest.mock('@utils/avisoComAppAberto', () => ({ mostrarAvisoComAppAberto: jest.fn() }));

const assinarMock = assinar as jest.Mock;
const sair = jest.fn();
let mudou: ((s: string) => void) | undefined;

beforeEach(() => {
  jest.clearAllMocks();
  assinarMock.mockReturnValue(sair);
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_e, fn) => {
    mudou = fn as (s: string) => void;
    return { remove: jest.fn() } as never;
  });
  useAuthStore.setState({ accessToken: 'tk' });
});

describe('useAvisosAoVivo (DEC-305)', () => {
  it('com login e o app na frente assina; no fundo desassina; ao voltar, assina de novo', () => {
    renderHook(() => useAvisosAoVivo());
    expect(assinarMock).toHaveBeenCalledWith(DESTINO_DOS_AVISOS, 'personal', expect.any(Function));
    act(() => mudou?.('background'));
    expect(sair).toHaveBeenCalledTimes(1);
    act(() => mudou?.('active'));
    expect(assinarMock).toHaveBeenCalledTimes(2);
  });

  it('sem login, não assina', () => {
    useAuthStore.setState({ accessToken: null });
    renderHook(() => useAvisosAoVivo());
    expect(assinarMock).not.toHaveBeenCalled();
  });

  it('a mensagem que chega vira o aviso, e o recibo sai com o id', () => {
    renderHook(() => useAvisosAoVivo());
    const aoReceber = assinarMock.mock.calls[0][2];
    aoReceber({ body: JSON.stringify({ id: 'al1', title: 'Pedido aceito', body: 'x', data: { type: 'CUT_ACCEPTED' } }) });
    expect(mostrarAvisoComAppAberto).toHaveBeenCalledWith({ id: 'al1', title: 'Pedido aceito', body: 'x', data: { type: 'CUT_ACCEPTED' } });
    expect(publicar).toHaveBeenCalledWith(DESTINO_DO_RECIBO, { id: 'al1' });
  });

  it('mensagem quebrada: nada; sem id, mostra sem recibo', () => {
    tratarAvisoAoVivo('{nao e json');
    expect(mostrarAvisoComAppAberto).not.toHaveBeenCalled();
    tratarAvisoAoVivo(JSON.stringify({ title: 'Oi' }));
    expect(mostrarAvisoComAppAberto).toHaveBeenCalledTimes(1);
    expect(publicar).not.toHaveBeenCalled();
  });
});
