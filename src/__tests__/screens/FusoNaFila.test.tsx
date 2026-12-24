/**
 * A hora e a da loja, e sem o fuso vale Sao Paulo (DEC-519): estes casos sao com o celular la. O CI roda em UTC.
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Sao_Paulo"}
 */
import { renderWithProviders } from '../utils/renderWithProviders';
import { QueueStatus } from '@screens/QueueStatus';
import { useQueueCountdown } from '@hooks/useQueueCountdown';
import { useFusoDaLoja } from '@hooks/useFusoDaLoja';

// fuso-da-loja (DEC-519, 524 e 527) na tela da fila, com o celular em São Paulo.

// A chave do codigo de inicio (DEC-375) vem do /features/me por react-query: aqui, desligada.
jest.mock('@hooks/useRecursos', () => ({ useRecurso: () => false }));
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn().mockResolvedValue('1'), setItemAsync: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
  useRoute: () => ({ params: { professionalId: 'p1', establishmentId: 'e1' } }),
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('@hooks/useMostraPosicao', () => ({ useMostraPosicao: () => true }));
jest.mock('@hooks/useFusoDaLoja', () => ({ useFusoDaLoja: jest.fn() }));
jest.mock('@hooks/useQueueCountdown', () => ({ useQueueCountdown: jest.fn() }));
jest.mock('@hooks/useSwapOffers', () => ({
  useSwapOffers: () => ({ data: [] }),
  useMeusPedidosDeTroca: () => ({ data: [], refetch: jest.fn() }),
}));
jest.mock('@stores/authStore', () => ({
  useAuthStore: (sel: (s: unknown) => unknown) => sel({ accessToken: 'tk', user: { id: 'u1' } }),
}));
jest.mock('@stores/ratedStore', () => ({ useRatedStore: (sel: (s: unknown) => unknown) => sel({ ids: [] }) }));
jest.mock('@stores/queueStore', () => {
  const estado = { leaveQueue: jest.fn(), updateQueue: jest.fn() };
  const useQueueStore = (sel: (s: unknown) => unknown) => sel(estado);
  useQueueStore.getState = () => ({ joinQueue: jest.fn() });
  return { useQueueStore };
});
jest.mock('@components/SwapOffersModal', () => ({ SwapOffersModal: () => null }));
jest.mock('@components/ChangeTurnModal', () => ({ ChangeTurnModal: () => null }));
jest.mock('@components/RescheduleModal', () => ({ RescheduleModal: () => null }));
jest.mock('@components/RatingModal', () => ({ RatingModal: () => null }));
jest.mock('@components/QueueDisclaimerModal', () => ({ QueueDisclaimerModal: () => null }));

const mockCountdown = useQueueCountdown as jest.Mock;
const mockFuso = useFusoDaLoja as jest.Mock;

function fila() {
  return {
    remaining: 40,
    semPrevisao: false,
    elapsedSeconds: 0,
    color: '#163300',
    isInQueue: true,
    isBeingAttended: false,
    isPaused: false,
    isFinished: false,
    refresh: jest.fn(),
    activeQueue: {
      attendanceId: 'a1',
      professionalId: 'p1',
      professionalName: 'Carlos',
      establishmentId: 'e1',
      establishmentName: 'Barbearia',
      enteredAt: Date.parse('2026-12-24T13:00:00Z'), // 10:00 no celular
      estimatedMinutes: 40,
      status: 'SCHEDULED',
      position: 4,
      initialPosition: 6,
    },
  };
}

describe('QueueStatus — a hora da loja', () => {
  it('em outro fuso: a hora da loja grande, a do celular embaixo e o "i"', () => {
    mockCountdown.mockReturnValue(fila());
    mockFuso.mockReturnValue('America/Manaus');
    const { getByText, getByTestId } = renderWithProviders(<QueueStatus />);
    expect(mockFuso).toHaveBeenCalledWith('e1');
    expect(getByTestId('inicio-estimado')).toHaveTextContent(/09:40/);
    expect(getByText('horário da loja · 10:40 no seu celular')).toBeTruthy();
    expect(getByTestId('info-do-fuso')).toBeTruthy();
  });

  it('na mesma hora, ou sem a loja: como sempre', () => {
    mockCountdown.mockReturnValue(fila());
    mockFuso.mockReturnValue(undefined);
    const { getByTestId, queryByTestId } = renderWithProviders(<QueueStatus />);
    expect(getByTestId('inicio-estimado')).toHaveTextContent(/10:40/);
    expect(queryByTestId('inicio-no-celular')).toBeNull();
  });

  it('em atendimento: o término com as duas horas', () => {
    const f = fila();
    mockCountdown.mockReturnValue({
      ...f,
      isInQueue: false,
      isBeingAttended: true,
      activeQueue: { ...f.activeQueue, status: 'IN_PROGRESS', startedAt: Date.parse('2026-12-24T13:00:00Z'), serviceMinutes: 30 },
    });
    mockFuso.mockReturnValue('America/Rio_Branco');
    const { getByText } = renderWithProviders(<QueueStatus />);
    expect(getByText('08:30 (horário da loja) · 10:30 no seu celular')).toBeTruthy();
  });
});
