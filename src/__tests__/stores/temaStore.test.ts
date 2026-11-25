import * as SecureStore from 'expo-secure-store';

import { useTemaStore, LIMITE_DA_LEITURA_MS } from '@stores/temaStore';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(async () => undefined),
}));
const store = SecureStore as jest.Mocked<typeof SecureStore>;
const estadoInicial = useTemaStore.getState();

describe('temaStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useTemaStore.setState(estadoInicial);
  });

  it('o PADRAO e automatico: segue o aparelho (DEC-241)', () => {
    expect(estadoInicial.preferencia).toBe('automatico');
  });

  it('escolher guarda no aparelho; valor estranho cai no automatico', async () => {
    await useTemaStore.getState().escolher('escuro');
    expect(store.setItemAsync).toHaveBeenCalledWith('vupth_tema', 'escuro');
    expect(useTemaStore.getState().preferencia).toBe('escuro');
    await useTemaStore.getState().escolher('noturno' as never);
    expect(store.setItemAsync).toHaveBeenLastCalledWith('vupth_tema', 'automatico');
    expect(useTemaStore.getState().preferencia).toBe('automatico');
  });

  it('restaurar le do aparelho', async () => {
    store.getItemAsync.mockResolvedValueOnce('claro');
    await useTemaStore.getState().restaurar();
    expect(store.getItemAsync).toHaveBeenCalledWith('vupth_tema');
    expect(useTemaStore.getState()).toMatchObject({ preferencia: 'claro' });
  });

  it.each([null, '', 'dark', 'ESCURO', '1'])('restaurar com %p guardado volta ao automatico', async (guardado) => {
    useTemaStore.setState({ preferencia: 'escuro' });
    store.getItemAsync.mockResolvedValueOnce(guardado);
    await useTemaStore.getState().restaurar();
    expect(useTemaStore.getState()).toMatchObject({ preferencia: 'automatico' });
  });

  it('falha do armazenamento nao quebra e o app segue no automatico', async () => {
    store.getItemAsync.mockRejectedValueOnce(new Error('x'));
    await expect(useTemaStore.getState().restaurar()).resolves.toBeUndefined();
    expect(useTemaStore.getState().preferencia).toBe('automatico');
    store.setItemAsync.mockRejectedValueOnce(new Error('x'));
    await expect(useTemaStore.getState().escolher('escuro')).resolves.toBeUndefined();
    expect(useTemaStore.getState().preferencia).toBe('escuro');
  });

  it('cofre que nao responde nao prende o app: passado o limite abre no automatico', async () => {
    jest.useFakeTimers();
    try {
      store.getItemAsync.mockReturnValueOnce(new Promise(() => {}));
      useTemaStore.setState({ preferencia: 'escuro' });
      const leitura = useTemaStore.getState().restaurar();
      await jest.advanceTimersByTimeAsync(LIMITE_DA_LEITURA_MS);
      await leitura;
      expect(useTemaStore.getState()).toMatchObject({ preferencia: 'automatico' });
    } finally {
      jest.useRealTimers();
    }
  });
});
