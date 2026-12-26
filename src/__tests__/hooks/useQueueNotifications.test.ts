import { renderHook, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { useQueueNotifications } from '@hooks/useQueueNotifications';
import { useQueueStore } from '@stores/queueStore';
import { useConviteDeTrocaStore } from '@stores/conviteDeTrocaStore';
import { usePedidoDeCorteStore } from '@stores/pedidoDeCorteStore';

// cobertura-98 (08/10): as duas assinaturas STOMP — a pessoal e a fila da loja.

type Handler = (m: { body: string }) => void;
const mockAssinaturas: Record<string, Handler> = {};
const mockSair = jest.fn();
const mockHandle = jest.fn();
const mockNotificar = jest.fn();

jest.mock('expo-secure-store');
jest.mock('expo-notifications', () => ({ scheduleNotificationAsync: (...a: unknown[]) => mockNotificar(...a) }));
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

beforeEach(() => {
  jest.clearAllMocks();
  for (const k of Object.keys(mockAssinaturas)) delete mockAssinaturas[k];
  useQueueStore.setState({
    activeQueue: { attendanceId: 'a1', establishmentId: 'e1', status: 'SCHEDULED' },
    updateQueue,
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
            { id: 'x', status: 'SCHEDULED', estimatedMinutes: 20 },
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

  it('a fila da loja traz o status, a posição e a espera, numa gravação só', () => {
    renderHook(() => useQueueNotifications(true));
    mockAssinaturas[FILA](broadcast('LATE'));
    expect(updateQueue).toHaveBeenCalledTimes(1);
    expect(updateQueue).toHaveBeenCalledWith({ status: 'LATE', position: 2, estimatedMinutes: 20, enteredAt: expect.any(Number) });
  });

  // posicao-em-tempo-real (DEC-499): com a fila de verdade, e nao com a gravacao simulada.
  describe('alguém à frente saiu da fila (3º "Não chegou")', () => {
    const daFila = (ids: string[], emAtendimento = true) => ({
      body: JSON.stringify({
        professionals: [
          {
            current_attendance: emAtendimento ? { id: 'c', status: 'IN_PROGRESS', estimatedMinutes: 30 } : null,
            waiting_list: ids.map((id) => ({ id, status: 'SCHEDULED', estimatedMinutes: 20 })),
          },
        ],
      }),
    });

    beforeEach(() => {
      useQueueStore.setState({
        ...useQueueStore.getInitialState(),
        activeQueue: { attendanceId: 'a1', establishmentId: 'e1', status: 'LATE', position: 3, estimatedMinutes: 70, enteredAt: 0, initialPosition: 5 },
      } as never);
    });

    it('quem está depois sobe um lugar e a espera encolhe, sem esperar a consulta', async () => {
      renderHook(() => useQueueNotifications(true));
      mockAssinaturas[FILA](daFila(['x', 'a1']));
      await waitFor(() => expect(useQueueStore.getState().activeQueue?.position).toBe(2));
      const fila = useQueueStore.getState().activeQueue!;
      expect(fila.estimatedMinutes).toBe(50);
      expect(fila.status).toBe('SCHEDULED');
      expect(fila.enteredAt).toBeGreaterThan(0);
      expect(fila.initialPosition).toBe(5);
    });

    it('virou o próximo: posição 1, só com o resto de quem está em atendimento', async () => {
      renderHook(() => useQueueNotifications(true));
      mockAssinaturas[FILA](daFila(['a1', 'x']));
      await waitFor(() => expect(useQueueStore.getState().activeQueue?.position).toBe(1));
      expect(useQueueStore.getState().activeQueue?.estimatedMinutes).toBe(30);
    });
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
    await fx.pedidoDeCorteRespondido('c1', 'aceita');
    expect(usePedidoDeCorteStore.getState().pedidos).toEqual([]);
  });

  it('entrou um cliente sem app: só a posição e a espera mudam, sem aviso nem notificação (DEC-597)', () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    renderHook(() => useQueueNotifications(true));
    mockAssinaturas[FILA]({
      body: JSON.stringify({
        professionals: [
          {
            current_attendance: null,
            waiting_list: [
              { id: 'x', status: 'SCHEDULED', estimatedMinutes: 20 },
              { id: 'sem-app', status: 'SCHEDULED', estimatedMinutes: 30 },
              { id: 'a1', status: 'SCHEDULED' },
            ],
          },
        ],
      }),
    });
    expect(updateQueue).toHaveBeenCalledTimes(1);
    expect(updateQueue).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'SCHEDULED', position: 3, estimatedMinutes: 50 }),
    );
    expect(mockHandle).not.toHaveBeenCalled();
    expect(alerta).not.toHaveBeenCalled();
    expect(mockNotificar).not.toHaveBeenCalled();
    alerta.mockRestore();
  });

  describe('entrou um cliente sem app atrás de mim (DEC-597): não vejo nada de diferente', () => {
    const fila = (depois: string[], frente = ['x']) => ({
      body: JSON.stringify({
        professionals: [
          {
            current_attendance: { id: 'c', status: 'IN_PROGRESS', estimatedMinutes: 30 },
            waiting_list: [...frente, 'a1', ...depois].map((id) => ({ id, status: 'SCHEDULED', estimatedMinutes: 20 })),
          },
        ],
      }),
    });
    const entrei = 1_000;

    beforeEach(() => {
      useQueueStore.setState({
        ...useQueueStore.getInitialState(),
        // O servidor já descontou o que passou do atendimento atual: 25, e não os 50 da soma cheia.
        activeQueue: { attendanceId: 'a1', establishmentId: 'e1', status: 'SCHEDULED', position: 2, estimatedMinutes: 25, enteredAt: entrei },
      } as never);
    });

    it('na primeira mensagem, a posição e a espera ficam como estavam', async () => {
      renderHook(() => useQueueNotifications(true));
      mockAssinaturas[FILA](fila(['sem-app']));
      await new Promise((r) => setTimeout(r, 0));
      expect(useQueueStore.getState().activeQueue).toMatchObject({ position: 2, estimatedMinutes: 25, enteredAt: entrei });
    });

    it('nas seguintes também; só quando a minha frente muda a espera muda', async () => {
      renderHook(() => useQueueNotifications(true));
      mockAssinaturas[FILA](fila([]));
      mockAssinaturas[FILA](fila(['sem-app']));
      mockAssinaturas[FILA](fila(['sem-app', 'outro']));
      await new Promise((r) => setTimeout(r, 0));
      expect(useQueueStore.getState().activeQueue).toMatchObject({ position: 2, estimatedMinutes: 25, enteredAt: entrei });
      mockAssinaturas[FILA](fila(['sem-app', 'outro'], []));
      await waitFor(() => expect(useQueueStore.getState().activeQueue).toMatchObject({ position: 1, estimatedMinutes: 30 }));
    });
  });

  it('fora da lista: nada', () => {
    renderHook(() => useQueueNotifications(true));
    mockAssinaturas[FILA]({ body: JSON.stringify({ professionals: [] }) });
    expect(updateQueue).not.toHaveBeenCalled();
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
