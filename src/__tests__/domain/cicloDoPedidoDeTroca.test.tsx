import { ReactNode } from 'react';
import { Alert } from 'react-native';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { handleQueueNotification } from '@domain/queue/notifications';
import { QueueNotification } from '@domain/queue/types';
import { acceptOfferErrorMessage, PEDIDO_INDISPONIVEL, pedidoEncerrado } from '@domain/queue/swap';
import { mensagemDoErro } from '@domain/erros/mensagemDoErro';
import { semEncerrados, useConviteDeTrocaStore } from '@stores/conviteDeTrocaStore';
import { useMeusPedidosDeTroca, useSwapOffers } from '@hooks/useSwapOffers';
import { useAuthStore } from '@stores/authStore';
import { swapOfferService, SwapOfferResponse } from '@services/swapOfferService';
import { confirmarTrocaPeloPush, recusarTrocaPeloPush } from '@utils/trocaPeloPush';

// ciclo-do-pedido-de-troca (DEC-282, Backend 6cc995ba): o pedido encerrado some das telas e da bolinha
// sem sair e voltar; agir sobre ele (409 SWAP_UNAVAILABLE) diz "Este pedido não está mais disponível.".
jest.mock('expo-secure-store');
jest.mock('expo-notifications', () => ({ scheduleNotificationAsync: jest.fn() }));
jest.mock('@services/swapOfferService', () => ({
  swapOfferService: {
    listAcceptable: jest.fn(),
    listMine: jest.fn(),
    acceptRequest: jest.fn(),
    accept: jest.fn(),
    refuseRequest: jest.fn(),
  },
}));
jest.mock('@services/attendanceService', () => ({ attendanceService: { acceptEarlierTurn: jest.fn() } }));

const svc = swapOfferService as unknown as Record<string, jest.Mock>;
const encerrado = { response: { status: 409, data: { code: 'SWAP_UNAVAILABLE' } } };
const oferta = (id: string) => ({ id }) as SwapOfferResponse;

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
  useConviteDeTrocaStore.setState({ atual: null, jaMostradas: [], naoVistas: [], encerrados: [], buscasPedidas: 0 });
});

describe('WS: SWAP_OFFER_CLOSED e SWAP_REQUEST_CLOSED', () => {
  const notif = (type: QueueNotification['type'], swapId?: string): QueueNotification => ({
    type, attendanceId: 'a', establishmentId: 'e', message: 'Este pedido não está mais disponível.', timestamp: 't', swapId,
  });

  it.each(['SWAP_OFFER_CLOSED', 'SWAP_REQUEST_CLOSED'] as const)('%s encerra pelo swapId, sem alerta', (tipo) => {
    const fx = { updateQueue: jest.fn(), leaveQueue: jest.fn(), alert: jest.fn(), pedidoDeTrocaEncerrado: jest.fn() };
    handleQueueNotification(notif(tipo, 's1'), fx);
    expect(fx.pedidoDeTrocaEncerrado).toHaveBeenCalledWith('s1');
    expect(fx.alert).not.toHaveBeenCalled();
  });

  it('sem swapId não faz nada', () => {
    const fx = { updateQueue: jest.fn(), leaveQueue: jest.fn(), alert: jest.fn(), pedidoDeTrocaEncerrado: jest.fn() };
    handleQueueNotification(notif('SWAP_OFFER_CLOSED'), fx);
    expect(fx.pedidoDeTrocaEncerrado).not.toHaveBeenCalled();
  });
});

describe('conviteDeTrocaStore.encerrar', () => {
  it('fecha o convite do pedido, apaga a bolinha dele e pede busca', () => {
    useConviteDeTrocaStore.setState({ atual: oferta('s1'), naoVistas: ['s1', 's2'] });
    useConviteDeTrocaStore.getState().encerrar('s1');
    const s = useConviteDeTrocaStore.getState();
    expect(s.atual).toBeNull();
    expect(s.naoVistas).toEqual(['s2']);
    expect(s.encerrados).toEqual(['s1']);
    expect(s.buscasPedidas).toBe(1);
  });

  it('outro convite aberto continua; encerrar duas vezes não repete', () => {
    useConviteDeTrocaStore.setState({ atual: oferta('s9') });
    useConviteDeTrocaStore.getState().encerrar('s1');
    useConviteDeTrocaStore.getState().encerrar('s1');
    expect(useConviteDeTrocaStore.getState().atual?.id).toBe('s9');
    expect(useConviteDeTrocaStore.getState().encerrados).toEqual(['s1']);
  });

  it('semEncerrados tira só os encerrados', () => {
    expect(semEncerrados([oferta('a'), oferta('b')], ['a'])?.map((o) => o.id)).toEqual(['b']);
    expect(semEncerrados(undefined, ['a'])).toBeUndefined();
    const lista = [oferta('a')];
    expect(semEncerrados(lista, [])).toBe(lista);
  });
});

describe('as listas escondem o encerrado na hora', () => {
  it('aceitáveis: o pedido encerrado some sem esperar o servidor', async () => {
    svc.listAcceptable.mockResolvedValue({ data: [oferta('s1'), oferta('s2')] });
    const { result } = renderHook(() => useSwapOffers('p1', true), { wrapper: envolver() });
    await waitFor(() => expect(result.current.data?.length).toBe(2));
    await act(async () => useConviteDeTrocaStore.getState().encerrar('s1'));
    await waitFor(() => expect(result.current.data?.map((o) => o.id)).toEqual(['s2']));
  });

  it('meus pedidos: some e a lista busca de novo', async () => {
    svc.listMine.mockResolvedValue({ data: [oferta('m1')] });
    const { result } = renderHook(() => useMeusPedidosDeTroca(true), { wrapper: envolver() });
    await waitFor(() => expect(result.current.data?.length).toBe(1));
    await act(async () => useConviteDeTrocaStore.getState().encerrar('m1'));
    await waitFor(() => expect(result.current.data).toEqual([]));
    await waitFor(() => expect(svc.listMine).toHaveBeenCalledTimes(2));
  });
});

describe('409 SWAP_UNAVAILABLE', () => {
  it('as mensagens dizem que o pedido não está mais disponível', () => {
    expect(PEDIDO_INDISPONIVEL).toBe('Este pedido não está mais disponível.');
    expect(acceptOfferErrorMessage('SWAP_UNAVAILABLE')).toBe(PEDIDO_INDISPONIVEL);
    expect(mensagemDoErro({ isAxiosError: true, response: { status: 409, data: { code: 'SWAP_UNAVAILABLE', message: 'x' } } }, 'y')).toBe(PEDIDO_INDISPONIVEL);
    expect(pedidoEncerrado(encerrado)).toBe(true);
    expect(pedidoEncerrado({ response: { status: 422, data: { code: 'QUEUE_SWAP_NOT_ALLOWED' } } })).toBe(false);
    expect(pedidoEncerrado(null)).toBe(false);
  });

  it('tocar no aviso de um pedido encerrado (Trocar do push) mostra a mensagem', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    svc.acceptRequest.mockRejectedValue(encerrado);
    await confirmarTrocaPeloPush({ type: 'SWAP_REQUESTED', swapRequestId: 'r1' });
    expect(alerta).toHaveBeenCalledWith('Não foi possível trocar', PEDIDO_INDISPONIVEL);
    alerta.mockRestore();
  });

  it('o Recusar de um pedido encerrado também', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    svc.refuseRequest.mockRejectedValue(encerrado);
    await recusarTrocaPeloPush({ type: 'SWAP_REQUESTED', swapRequestId: 'r1' });
    expect(alerta).toHaveBeenCalledWith('Não foi possível recusar', PEDIDO_INDISPONIVEL);
    alerta.mockRestore();
  });
});
