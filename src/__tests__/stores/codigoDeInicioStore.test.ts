import * as SecureStore from 'expo-secure-store';

import { useCodigoDeInicioStore } from '@stores/codigoDeInicioStore';

jest.mock('expo-secure-store');
const setItem = SecureStore.setItemAsync as jest.Mock;
const getItem = SecureStore.getItemAsync as jest.Mock;

// codigo-de-inicio (DEC-303): o código fica no aparelho.
describe('codigoDeInicioStore', () => {
  beforeEach(() => {
    useCodigoDeInicioStore.setState({ codigos: {} });
    jest.clearAllMocks();
  });

  it('guarda e persiste; o mesmo código de novo não grava', async () => {
    await useCodigoDeInicioStore.getState().guardar('a1', '042');
    expect(useCodigoDeInicioStore.getState().codigos).toEqual({ a1: '042' });
    expect(setItem).toHaveBeenCalledWith('vupth_codigos_de_inicio', JSON.stringify({ a1: '042' }));
    await useCodigoDeInicioStore.getState().guardar('a1', '042');
    expect(setItem).toHaveBeenCalledTimes(1);
  });

  it('guarda só os 10 últimos', async () => {
    for (let i = 0; i < 12; i++) await useCodigoDeInicioStore.getState().guardar(`a${i}`, String(i));
    const ids = Object.keys(useCodigoDeInicioStore.getState().codigos);
    expect(ids).toHaveLength(10);
    expect(ids).not.toContain('a0');
    expect(ids).toContain('a11');
  });

  it('sem disco, segue na memória', async () => {
    setItem.mockRejectedValueOnce(new Error('disco'));
    await useCodigoDeInicioStore.getState().guardar('a1', '042');
    expect(useCodigoDeInicioStore.getState().codigos.a1).toBe('042');
  });

  it('restaura o que estava no disco sem perder o da memória; disco ilegível não quebra', async () => {
    useCodigoDeInicioStore.setState({ codigos: { a2: '777' } });
    getItem.mockResolvedValueOnce(JSON.stringify({ a1: '042', a2: '000' }));
    await useCodigoDeInicioStore.getState().restaurar();
    expect(useCodigoDeInicioStore.getState().codigos).toEqual({ a1: '042', a2: '777' });
    getItem.mockResolvedValueOnce('{quebrado');
    await expect(useCodigoDeInicioStore.getState().restaurar()).resolves.toBeUndefined();
    getItem.mockResolvedValueOnce(null);
    await useCodigoDeInicioStore.getState().restaurar();
    expect(useCodigoDeInicioStore.getState().codigos.a1).toBe('042');
  });
});
