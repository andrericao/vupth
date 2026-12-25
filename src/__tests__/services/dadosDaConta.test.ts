import fs from 'fs';
import path from 'path';
import * as SecureStore from 'expo-secure-store';

import { CHAVES_DA_CONTA, limparAoEncerrarSessao, limparDadosDaConta, limparPreferenciasDaConta } from '@services/dadosDaConta';
import { queryClient } from '@services/queryClient';
import { useCodigoDeInicioStore } from '@stores/codigoDeInicioStore';
import { useFavoritesStore } from '@stores/favoritesStore';
import { useLocationStore } from '@stores/locationStore';
import { usePedidoDeCorteStore } from '@stores/pedidoDeCorteStore';
import { usePendingSwapStore } from '@stores/pendingSwapStore';
import { useQueueStore } from '@stores/queueStore';
import { useRatedStore } from '@stores/ratedStore';

// limpar-dados-ao-sair (André, 18/12; DEC-419): nada da conta fica no aparelho.

jest.mock('expo-secure-store');

const apagar = SecureStore.deleteItemAsync as jest.Mock;
const gravar = SecureStore.setItemAsync as jest.Mock;

beforeEach(() => {
  apagar.mockReset().mockResolvedValue(undefined);
  gravar.mockReset().mockResolvedValue(undefined);
  useQueueStore.setState({ activeQueue: { attendanceId: 'a1' } as never });
  usePedidoDeCorteStore.setState({ pedidos: [{ id: 'p1' }] as never });
  usePendingSwapStore.setState({ offers: [{ offerId: 'o1' }] as never });
  useCodigoDeInicioStore.setState({ codigos: { a1: '123' } });
  useRatedStore.setState({ ids: ['a0'] });
  useFavoritesStore.setState({ ids: ['loja'] });
});

afterAll(() => queryClient.clear());

it('limpa a memória na hora, sem esperar o disco', () => {
  void limparDadosDaConta();
  expect(useQueueStore.getState().activeQueue).toBeNull();
  expect(usePedidoDeCorteStore.getState().pedidos).toEqual([]);
  expect(usePendingSwapStore.getState().offers).toEqual([]);
  expect(useCodigoDeInicioStore.getState().codigos).toEqual({});
  expect(useRatedStore.getState().ids).toEqual([]);
});

it('apaga cada chave da conta do disco, mesmo se uma falhar', async () => {
  apagar.mockRejectedValueOnce(new Error('disco'));
  await limparDadosDaConta();
  expect(apagar.mock.calls.map((c) => c[0])).toEqual(CHAVES_DA_CONTA);
});

it('as chaves são as mesmas que as stores gravam', () => {
  const stores = path.resolve(__dirname, '../../stores');
  const texto = fs.readdirSync(stores).map((f) => fs.readFileSync(path.join(stores, f), 'utf8')).join('\n');
  [...CHAVES_DA_CONTA, 'vupth_favorite_establishments'].forEach((c) => expect(texto).toContain(`'${c}'`));
});

it('a sessão que cai leva o cache da API, e os favoritos ficam', async () => {
  queryClient.setQueryData(['client-attendances', null, 25], { pages: [] });
  await limparAoEncerrarSessao();
  expect(queryClient.getQueryData(['client-attendances', null, 25])).toBeUndefined();
  expect(useFavoritesStore.getState().ids).toEqual(['loja']);
});

it('a sessão acabou: o código da medição de uso sai do aparelho (DEC-493)', async () => {
  await limparAoEncerrarSessao();
  expect(apagar).toHaveBeenCalledWith('vupth_medicao_id');
});

it('sair apaga favoritos e o local da conta, e guarda a coordenada do aparelho', async () => {
  useLocationStore.setState({ location: { city: 'Ipatinga' } as never, resolved: true, coords: { latitude: 1, longitude: 2 }, gpsAsked: true });
  await limparPreferenciasDaConta();
  expect(useFavoritesStore.getState().ids).toEqual([]);
  expect(useLocationStore.getState()).toMatchObject({ location: null, resolved: false, gpsAsked: true, coords: { latitude: 1 } });
  expect(apagar).toHaveBeenCalledWith('vupth_favorite_establishments');
  expect(JSON.parse(gravar.mock.calls.at(-1)[1])).toMatchObject({ location: null, resolved: false, gpsAsked: true });
});
