import { fireEvent } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { Recentes } from '@screens/Recentes';

// perfil-em-menus (CLI-12): Perfil → Recentes, com as faltas, as multas e as últimas atividades.

const mockParentNavigate = jest.fn();
let mockFaltas: unknown = null;
let mockMultas: unknown = null;
let mockHistorico: unknown[] = [];

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true, getParent: () => ({ navigate: mockParentNavigate }) }),
  useFocusEffect: (cb: () => void) => cb(),
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('@hooks/useFaltas', () => ({ useFaltas: () => ({ data: mockFaltas, refetch: jest.fn() }) }));
jest.mock('@hooks/useMultasPendentes', () => ({ useMultasPendentes: () => ({ data: mockMultas, refetch: jest.fn() }) }));
jest.mock('@hooks/useAttendances', () => ({ useClientAttendances: () => ({ data: mockHistorico }) }));

beforeEach(() => {
  mockFaltas = null;
  mockMultas = null;
  mockHistorico = [];
  mockParentNavigate.mockClear();
});

describe('Recentes', () => {
  it('sem nada: os vazios de cada parte', () => {
    mockFaltas = { absence_count: 0, absence_limit: 3, prepay_required: false };
    const tela = renderWithProviders(<Recentes />);
    expect(tela.getByText('Nenhuma falta nos últimos 90 dias.')).toBeTruthy();
    expect(tela.getByTestId('recentes-sem-multa')).toBeTruthy();
    expect(tela.getByText('Nenhuma atividade ainda.')).toBeTruthy();
    expect(tela.queryByTestId('recentes-pagamento-adiantado')).toBeNull();
  });

  it('com faltas no limite, multa e atividades; o botão leva a Atendimentos', () => {
    mockFaltas = { absence_count: 3, absence_limit: 3, prepay_required: true };
    mockMultas = { total: 3, penalties: [{ penaltyId: 'p1', type: 'LATE_CANCEL', amount: 3, originProfessionalName: 'Bia' }] };
    mockHistorico = [{ id: 'a1', status: 'FINISHED', professionalName: 'Bia', scheduledTime: '2026-12-01T12:00:00Z', startTime: null, endTime: null }];
    const tela = renderWithProviders(<Recentes />);
    expect(tela.getByText('3 de 3 faltas nos últimos 90 dias.')).toBeTruthy();
    expect(tela.getByTestId('recentes-pagamento-adiantado')).toBeTruthy();
    expect(tela.getByText('R$ 3,00 em multa, cobrada no próximo atendimento.')).toBeTruthy();
    expect(tela.getByTestId('recentes-multa-p1')).toBeTruthy();
    expect(tela.getByTestId('recentes-atividade-a1')).toBeTruthy();
    fireEvent.press(tela.getByTestId('recentes-ver-atendimentos'));
    expect(mockParentNavigate).toHaveBeenCalledWith('atendimentosTab', { screen: 'attendances' });
  });
});
