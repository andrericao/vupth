import { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { useSwapOffers } from '@hooks/useSwapOffers';
import { swapOfferService } from '@services/swapOfferService';
import { useAuthStore } from '@stores/authStore';
import { useConviteDeTrocaStore } from '@stores/conviteDeTrocaStore';

// adiar-corte-so-popup / troca-de-vez-pedido-nao-aparece (CLI-4/5; Backend 29b3a89): o SWAP_OFFER_CREATED faz a
// lista de aceitaveis buscar na hora, sem esperar o poll de 20 s; o convite de troca abre com o pedido novo.
jest.mock('expo-secure-store');
jest.mock('@services/swapOfferService', () => ({ swapOfferService: { listAcceptable: jest.fn() } }));

const listar = swapOfferService.listAcceptable as jest.Mock;

function envolver() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  function ComQueryClient({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return ComQueryClient;
}

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ accessToken: 'tk' } as never);
  useConviteDeTrocaStore.setState({ buscasPedidas: 0 });
  listar.mockResolvedValue({ data: [] });
});

describe('useSwapOffers — pedido novo pelo push ou WS', () => {
  it('pedirBusca faz a lista buscar de novo na hora', async () => {
    renderHook(() => useSwapOffers('p1', true), { wrapper: envolver() });
    await waitFor(() => expect(listar).toHaveBeenCalledTimes(1));
    listar.mockResolvedValue({ data: [{ id: 'o1' }] });
    await act(async () => {
      useConviteDeTrocaStore.getState().pedirBusca();
    });
    await waitFor(() => expect(listar).toHaveBeenCalledTimes(2));
    expect(listar).toHaveBeenLastCalledWith('p1', 'tk');
  });

  it('fora da fila (desligado), o pedido de busca não chama o servidor', async () => {
    renderHook(() => useSwapOffers('p1', false), { wrapper: envolver() });
    await act(async () => {
      useConviteDeTrocaStore.getState().pedirBusca();
    });
    expect(listar).not.toHaveBeenCalled();
  });
});
