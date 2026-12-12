import { renderHook } from '@testing-library/react-native';

import { useQueueNotifications } from '@hooks/useQueueNotifications';
import { useQueueStore } from '@stores/queueStore';
import { useConviteDeTrocaStore } from '@stores/conviteDeTrocaStore';
import { usePedidoDeCorteStore } from '@stores/pedidoDeCorteStore';

// cobertura-98 (08/10): as duas assinaturas STOMP — a pessoal e a fila da loja.

type Handler = (m: { body: string }) => void;
const mockAssinaturas: Record<string, Handler> = {};
const mockSair = jest.fn();
const mockHandle = jest.fn();

jest.mock('expo-secure-store');
jest.mock('@services/stompCompartilhado', () => ({
  assinar: (destino: string, _papel: string, fn: Handler) => {
    mockAssinaturas[destino] = fn;
    return mockSair;
  },
}));
jest.mock('@domain/queue/notifications', () => ({
  handleQueueNotification: (...a: unknown[]) => mockHandle(...a),
}));

const updateQueue = jest.fn();
const reanchorQueue = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  for (const k of Object.keys(mockAssinaturas)) delete mockAssinaturas[k];
  useQueueStore.setState({
    activeQueue: { attendanceId: 'a1', establishmentId: 'e1', status: 'SCHEDULED' },
    updateQueue,
    reanchorQueue,
  } as never);
});

const FILA = '/topic/establishment/e1/queue';

function broadcast(status: string) {
  return {
    body: JSON.stringify({
      professionals: [
        {
          current_attendance: null,
          waiting_list: [
            { id: 'x', status: 'SCHEDULED', estimated_duration_minutes: 20 },
            { id: 'a1', status },
          ],
        },
      ],
    }),
  };
}

describe('useQueueNotifications', () => {
  it('desligado, não assina nada', () => {
    renderHook(() => useQueueNotifications(false));
    expect(Object.keys(mockAssinaturas)).toHaveLength(0);
  });

  it('a notificação pessoal vai para o tratador, com o atendimento ativo', () => {
    renderHook(() => useQueueNotifications(true));
    mockAssinaturas['/user/queue/notifications']({ body: JSON.stringify({ type: 'ATTENDANCE_STARTED' }) });
    expect(mockHandle).toHaveBeenCalledWith(
      { type: 'ATTENDANCE_STARTED' },
      expect.objectContaining({ activeAttendanceId: 'a1' }),
    );
  });

  it('mensagem pessoal quebrada não derruba', () => {
    renderHook(() => useQueueNotifications(true));
    expect(() => mockAssinaturas['/user/queue/notifications']({ body: '{' })).not.toThrow();
  });

  it('a fila da loja re-ancora a espera e troca o status quando mudou', () => {
    renderHook(() => useQueueNotifications(true));
    mockAssinaturas[FILA](broadcast('LATE'));
    expect(updateQueue).toHaveBeenCalledWith({ status: 'LATE' });
    expect(reanchorQueue).toHaveBeenCalled();
  });

  it('mesmo status: só re-ancora', () => {
    renderHook(() => useQueueNotifications(true));
    mockAssinaturas[FILA](broadcast('SCHEDULED'));
    expect(updateQueue).not.toHaveBeenCalled();
    expect(reanchorQueue).toHaveBeenCalled();
  });

  it('a fila mudou: as listas de pedidos de troca buscam de novo (DEC-282), mesmo fora da lista', () => {
    useConviteDeTrocaStore.setState({ buscasPedidas: 0 });
    renderHook(() => useQueueNotifications(true));
    mockAssinaturas[FILA](broadcast('SCHEDULED'));
    mockAssinaturas[FILA]({ body: JSON.stringify({ professionals: [] }) });
    expect(useConviteDeTrocaStore.getState().buscasPedidas).toBe(2);
  });

  it('o pedido encerrado pelo WS pessoal sai do convite e dos pedidos guardados', () => {
    renderHook(() => useQueueNotifications(true));
    mockAssinaturas['/user/queue/notifications']({ body: JSON.stringify({ type: 'SWAP_OFFER_CLOSED', swapId: 's1' }) });
    const fx = mockHandle.mock.calls[mockHandle.mock.calls.length - 1][1];
    useConviteDeTrocaStore.setState({ encerrados: [] });
    fx.pedidoDeTrocaEncerrado('s1');
    expect(useConviteDeTrocaStore.getState().encerrados).toEqual(['s1']);
  });

  it('a resposta do pedido de corte tira o pedido guardado (aceite-agendado)', async () => {
    usePedidoDeCorteStore.setState({
      pedidos: [{ id: 'c1', professionalId: 'p1', professionalName: '', establishmentId: 'e1', establishmentName: '', criadoEm: 0, expiraEm: null }],
    });
    renderHook(() => useQueueNotifications(true));
    mockAssinaturas['/user/queue/notifications']({ body: JSON.stringify({ type: 'CUT_ACCEPTED', cutRequestId: 'c1' }) });
    const fx = mockHandle.mock.calls[mockHandle.mock.calls.length - 1][1];
    await fx.pedidoDeCorteRespondido('c1');
    expect(usePedidoDeCorteStore.getState().pedidos).toEqual([]);
  });

  it('fora da lista: nada', () => {
    renderHook(() => useQueueNotifications(true));
    mockAssinaturas[FILA]({ body: JSON.stringify({ professionals: [] }) });
    expect(reanchorQueue).not.toHaveBeenCalled();
  });

  it('fila quebrada não derruba', () => {
    renderHook(() => useQueueNotifications(true));
    expect(() => mockAssinaturas[FILA]({ body: 'x' })).not.toThrow();
  });

  it('sem loja, assina só a pessoal; desmontar sai', () => {
    useQueueStore.setState({ activeQueue: null } as never);
    const { unmount } = renderHook(() => useQueueNotifications(true));
    expect(Object.keys(mockAssinaturas)).toEqual(['/user/queue/notifications']);
    unmount();
    expect(mockSair).toHaveBeenCalledTimes(1);
  });
});
