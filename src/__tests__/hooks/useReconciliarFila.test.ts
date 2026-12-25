import { renderHook, waitFor, act } from '@testing-library/react-native';

import { useReconciliarFila } from '@hooks/useReconciliarFila';
import { useAuthStore } from '@stores/authStore';
import { useQueueStore } from '@stores/queueStore';

// cobertura-98 (08/10): o servidor diz que ha atendimento e o aparelho nao sabe.

const mockHistory = jest.fn();
const mockJoin = jest.fn();

jest.mock('expo-secure-store');
jest.mock('@services/attendanceService', () => ({
  attendanceService: { listClientHistory: (...a: unknown[]) => mockHistory(...a) },
}));

const ativo = {
  id: 'a1',
  professionalId: 'p1',
  professionalName: 'C',
  establishmentId: 'e1',
  status: 'SCHEDULED',
  scheduledTime: '2026-10-08T10:00:00Z',
  services: [],
};

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ isAuthenticated: true, accessToken: 'tk' } as never);
  useQueueStore.setState({ activeQueue: null, joinQueue: mockJoin } as never);
  mockHistory.mockResolvedValue({ data: [ativo] });
  mockJoin.mockResolvedValue(undefined);
});

describe('useReconciliarFila', () => {
  it('reconstrói a fila do servidor quando o aparelho não tem', async () => {
    renderHook(() => useReconciliarFila());
    await waitFor(() => expect(mockJoin).toHaveBeenCalled());
  });

  it('com fila no aparelho, não busca', async () => {
    useQueueStore.setState({ activeQueue: { attendanceId: 'x' } } as never);
    renderHook(() => useReconciliarFila());
    await act(async () => {});
    expect(mockHistory).not.toHaveBeenCalled();
  });

  // etapa 42 (20/12): a fila do atendimento anterior, guardada no aparelho, escondia a nova.
  it('a fila guardada terminou: busca a nova', async () => {
    useQueueStore.setState({ activeQueue: { attendanceId: 'x', status: 'IN_PROGRESS' } } as never);
    renderHook(() => useReconciliarFila());
    await act(async () => {});
    expect(mockHistory).not.toHaveBeenCalled();
    await act(async () => useQueueStore.setState({ activeQueue: { attendanceId: 'x', status: 'FINISHED' } } as never));
    await waitFor(() => expect(mockJoin).toHaveBeenCalledWith(expect.objectContaining({ attendanceId: 'a1' })));
  });

  it('a fila guardada já estava encerrada ao abrir: busca a nova', async () => {
    useQueueStore.setState({ activeQueue: { attendanceId: 'x', status: 'FINISHED' } } as never);
    renderHook(() => useReconciliarFila());
    await waitFor(() => expect(mockJoin).toHaveBeenCalled());
  });

  it('terminou e não há outra no servidor: a encerrada fica (a tela de avaliar a usa) e busca uma vez só', async () => {
    mockHistory.mockResolvedValue({ data: [{ ...ativo, status: 'FINISHED' }] });
    useQueueStore.setState({ activeQueue: { attendanceId: 'a1', status: 'FINISHED' } } as never);
    const { rerender } = renderHook(() => useReconciliarFila());
    await waitFor(() => expect(mockHistory).toHaveBeenCalledTimes(1));
    rerender({});
    await act(async () => {});
    expect(mockHistory).toHaveBeenCalledTimes(1);
    expect(mockJoin).not.toHaveBeenCalled();
    expect(useQueueStore.getState().activeQueue).toMatchObject({ attendanceId: 'a1' });
  });

  it('sem nada ativo no servidor, não cria', async () => {
    mockHistory.mockResolvedValue({ data: null });
    renderHook(() => useReconciliarFila());
    await waitFor(() => expect(mockHistory).toHaveBeenCalled());
    expect(mockJoin).not.toHaveBeenCalled();
  });

  it('sem rede, tenta de novo na próxima sessão', async () => {
    mockHistory.mockRejectedValueOnce(new Error('rede'));
    const { rerender } = renderHook(() => useReconciliarFila());
    await waitFor(() => expect(mockHistory).toHaveBeenCalledTimes(1));
    act(() => useAuthStore.setState({ isAuthenticated: false, accessToken: null } as never));
    rerender({});
    act(() => useAuthStore.setState({ isAuthenticated: true, accessToken: 'tk2' } as never));
    rerender({});
    await waitFor(() => expect(mockJoin).toHaveBeenCalled());
  });

  it('desmontar antes da resposta não cria', async () => {
    let soltar: (v: unknown) => void = () => {};
    mockHistory.mockReturnValue(new Promise((r) => (soltar = r)));
    const { unmount } = renderHook(() => useReconciliarFila());
    unmount();
    await act(async () => soltar({ data: [ativo] }));
    expect(mockJoin).not.toHaveBeenCalled();
  });
});
