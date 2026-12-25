import { ReactNode } from 'react';
import { act, waitFor } from '@testing-library/react-native';
import { QueryClientProvider } from '@tanstack/react-query';

import { renderWithProviders } from '../utils/renderWithProviders';
import { Attendances } from '@screens/Attendances';
import { attendanceService } from '@services/attendanceService';
import { queryClient } from '@services/queryClient';
import { useAuthStore } from '@stores/authStore';
import { useQueueStore } from '@stores/queueStore';

// limpar-dados-ao-sair (André, 18/12, com prints): as abas seguem montadas ao sair. A fila era apagada, mas a rede de
// seguranca de Atendimentos a refazia do historico em cache, e o visitante via "Você está na fila". Aqui o cache, as
// stores e a tela são os de verdade.

jest.mock('expo-secure-store');
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@components/CartoesDeEncaixe', () => ({ CartoesDeEncaixe: () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), setParams: jest.fn(), getParent: () => ({ navigate: jest.fn() }) }),
  useRoute: () => ({ params: undefined }),
  useFocusEffect: jest.fn(),
  useScrollToTop: jest.fn(),
}));
jest.mock('@hooks/useTelaEmFoco', () => ({ useTelaEmFoco: () => false }));
jest.mock('@hooks/usePagamentosPendentes', () => ({ usePagamentosPendentes: () => ({ data: [], refetch: jest.fn() }) }));
jest.mock('@hooks/useMultasPendentes', () => ({ useMultasPendentes: () => ({ data: undefined, refetch: jest.fn() }) }));
jest.mock('@hooks/useIntentions', () => ({ useClientIntentions: () => ({ data: undefined, refetch: jest.fn() }) }));
jest.mock('@hooks/usePedidosAguardando', () => ({ usePedidosAguardando: () => ({ data: [], refetch: jest.fn() }) }));
jest.mock('@hooks/useOutOfQueueSwap', () => ({ useOutOfQueueSwap: () => ({ pending: [], refetchMyOffers: jest.fn() }) }));
jest.mock('@hooks/useMostraPosicao', () => ({ useMostraPosicao: () => true }));
jest.mock('@hooks/useQueueCountdown', () => {
  const { useQueueStore: fila } = jest.requireActual('@stores/queueStore');
  return { useQueueCountdown: () => ({ activeQueue: fila((s: { activeQueue: unknown }) => s.activeQueue), remaining: 10, isInQueue: true }) };
});
jest.mock('@services/authService', () => ({ authService: { logout: jest.fn().mockResolvedValue({}) } }));
jest.mock('@services/attendanceService', () => ({ attendanceService: { listClientHistoryPage: jest.fn() } }));

jest.setTimeout(90000);

const atendimento = {
  id: 'a1',
  status: 'SCHEDULED',
  professionalId: 'p1',
  professionalName: 'Pablo',
  establishmentId: 'e1',
  scheduledTime: new Date().toISOString(),
  services: [],
};

const concluido = { ...atendimento, id: 'a0', status: 'FINISHED', professionalName: 'Allan', rated: true };

const comCache = (filhos: ReactNode) => <QueryClientProvider client={queryClient}>{filhos}</QueryClientProvider>;

// Sem timer de coleta (24 h no app): ele seguraria o jest depois do teste.
beforeAll(() => queryClient.setDefaultOptions({ queries: { gcTime: Infinity } }));
afterAll(() => queryClient.clear());

it('sair com a aba Atendimentos montada: a fila e o histórico não voltam', async () => {
  (attendanceService.listClientHistoryPage as jest.Mock).mockResolvedValue({
    data: { items: [atendimento, concluido], page: 0, size: 25, totalItems: 2, totalPages: 1, hasNext: false },
  });
  useAuthStore.setState({ user: { id: 'u1', email: 'a@b.com', roles: ['CLIENT'] }, accessToken: 'tk', refreshToken: 'r', isAuthenticated: true });

  const tela = renderWithProviders(comCache(<Attendances />));
  // A rede de segurança, com sessão, continua recolocando a fila que o servidor conhece.
  await waitFor(() => expect(useQueueStore.getState().activeQueue?.attendanceId).toBe('a1'));
  expect(await tela.findByText('Pablo')).toBeTruthy();
  expect(tela.getByText(/Allan/)).toBeTruthy();

  await act(async () => {
    await useAuthStore.getState().logout();
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 50));
  });

  expect(useAuthStore.getState().isAuthenticated).toBe(false);
  expect(useQueueStore.getState().activeQueue).toBeNull();
  expect(tela.queryByText(/Pablo|Allan/)).toBeNull();
  expect(tela.getByText('Nenhum atendimento em andamento')).toBeTruthy();
});
