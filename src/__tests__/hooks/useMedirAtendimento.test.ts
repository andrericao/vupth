import { act, renderHook } from '@testing-library/react-native';

import { useMedirAtendimento } from '@hooks/useMedirAtendimento';
import { useCienciaStore } from '@stores/cienciaStore';
import { useQueueStore } from '@stores/queueStore';

jest.mock('expo-secure-store');
const mockMedir = jest.fn();
jest.mock('@services/medicao', () => ({
  ...jest.requireActual('@services/medicao'),
  medir: (...a: unknown[]) => mockMedir(...a),
}));

const fila = (attendanceId: string | undefined, status: string) =>
  act(() => useQueueStore.setState({ activeQueue: { attendanceId, status } as never }));

beforeEach(() => {
  jest.clearAllMocks();
  useQueueStore.setState({ activeQueue: null });
  useCienciaStore.setState({ ids: [] });
});

// posthog-no-app (DEC-490): "foi atendido" = o app viu o atendimento terminar.
describe('useMedirAtendimento', () => {
  it('terminou: conta uma vez, mesmo que uma consulta atrasada o faça voltar e terminar de novo', () => {
    renderHook(() => useMedirAtendimento());
    fila('a1', 'SCHEDULED');
    fila('a1', 'IN_PROGRESS');
    expect(mockMedir).not.toHaveBeenCalled();
    fila('a1', 'FINISHED');
    fila('a1', 'IN_PROGRESS');
    fila('a1', 'FINISHED');
    expect(mockMedir.mock.calls).toEqual([['foi_atendido', { avisou_atraso: 'nao' }]]);
  });

  it('diz se o app avisou o atraso deste atendimento, e conta o seguinte', () => {
    useCienciaStore.setState({ ids: ['a1'] });
    renderHook(() => useMedirAtendimento());
    fila('a1', 'IN_PROGRESS');
    fila('a1', 'FINISHED');
    fila('a2', 'IN_PROGRESS');
    fila('a2', 'FINISHED');
    expect(mockMedir.mock.calls).toEqual([
      ['foi_atendido', { avisou_atraso: 'sim' }],
      ['foi_atendido', { avisou_atraso: 'nao' }],
    ]);
  });

  it('não conta: saiu da fila, restaurado já terminado, sem id, ou depois de desmontar', () => {
    const { unmount } = renderHook(() => useMedirAtendimento());
    fila('a1', 'FINISHED');
    act(() => useQueueStore.setState({ activeQueue: null }));
    fila(undefined, 'SCHEDULED');
    fila(undefined, 'FINISHED');
    fila('a3', 'IN_PROGRESS');
    unmount();
    fila('a3', 'FINISHED');
    expect(mockMedir).not.toHaveBeenCalled();
  });
});
