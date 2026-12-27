import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { useCruzamentos } from '@hooks/useCruzamentos';
import { useAuthStore } from '@stores/authStore';
import { useCruzamentoStore } from '@stores/cruzamentoStore';

// cliente-em-duas-lojas (DEC-599, mockup ③, ⑤ e ⑦): o aviso que o push não trouxe e a marca do segundo.
jest.mock('expo-secure-store');
const mockPares = jest.fn();
jest.mock('@services/cruzamentoService', () => ({ cruzamentoService: { pares: (...a: unknown[]) => mockPares(...a) } }));
const mockMeus = jest.fn();
jest.mock('@services/swapOfferService', () => ({ swapOfferService: { listMine: (...a: unknown[]) => mockMeus(...a) } }));

const par = {
  first: { attendanceId: 'a', status: 'IN_PROGRESS' },
  second: { attendanceId: 'b', status: 'SCHEDULED' },
  kept: false,
  canRequestSwap: true,
  needsChoice: true,
};
const doPar = () => useCruzamentoStore.getState().par;

let client: QueryClient;
function montar(quantos: number) {
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return renderHook(() => useCruzamentos(quantos), { wrapper });
}

beforeEach(() => {
  jest.clearAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  useAuthStore.setState({ accessToken: 'tk' } as never);
  act(() => useCruzamentoStore.getState().fechar());
  mockMeus.mockResolvedValue({ data: [] });
});
afterEach(() => client.clear());

it('com um atendimento só, não pergunta nada', () => {
  const { result } = montar(1);
  expect(result.current('b')).toBeNull();
  expect(mockPares).not.toHaveBeenCalled();
});

it('par sem escolha: abre o aviso', async () => {
  mockPares.mockResolvedValue({ data: { pairs: [par] } });
  montar(2);
  await waitFor(() => expect(doPar()).toEqual(par));
});

it('mantido: não abre, e o segundo fica marcado', async () => {
  mockPares.mockResolvedValue({ data: { pairs: [{ ...par, kept: true }] } });
  const { result } = montar(2);
  await waitFor(() => expect(result.current('b')?.estado).toBe('Mantido'));
  await waitFor(() => expect(mockMeus).toHaveBeenCalled());
  expect(result.current('a')).toBeNull();
  expect(doPar()).toBeNull();
});

it('troca já pedida: não abre de novo, e o segundo diz que espera', async () => {
  mockPares.mockResolvedValue({ data: { pairs: [par] } });
  mockMeus.mockResolvedValue({ data: [{ id: 'o', status: 'OPEN', requesterAttendanceId: 'b' }] });
  const { result } = montar(2);
  await waitFor(() => expect(result.current('b')?.estado).toBe('Troca pedida'));
  expect(doPar()).toBeNull();
});

it('sem a rota no servidor: nada abre nem muda', async () => {
  mockPares.mockRejectedValue({ response: { status: 404 } });
  const { result } = montar(2);
  await waitFor(() => expect(mockPares).toHaveBeenCalled());
  expect(result.current('b')).toBeNull();
  expect(doPar()).toBeNull();
  expect(mockMeus).not.toHaveBeenCalled();
});
