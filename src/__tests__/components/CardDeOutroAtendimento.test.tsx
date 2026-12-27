import { waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { renderWithProviders } from '../utils/renderWithProviders';
import { CardDeOutroAtendimento } from '@components/CardDeOutroAtendimento';
import type { MarcaDoSegundo } from '@domain/attendance/cruzamento';
import { formatClockTime } from '@domain/queue/types';
import type { ClientAttendance } from '@services/attendanceService';
import { queueService } from '@services/queueService';
import { useAuthStore } from '@stores/authStore';

// cliente-em-duas-lojas (DEC-599, mockup ②): serviço, estado, loja e horário do atendimento da outra loja.
jest.mock('expo-secure-store');
jest.mock('@services/queueService', () => ({ queueService: { getWaitTime: jest.fn() } }));
jest.setTimeout(30000);

const espera = queueService.getWaitTime as jest.Mock;
const corte = {
  id: 'b1',
  clientId: 'u1',
  status: 'SCHEDULED',
  professionalName: 'Ricardo',
  establishmentName: 'Barbearia do Ricardo',
  startTime: null,
  services: [{ id: 's', customName: 'Corte', estimatedMinutes: 30 }],
} as unknown as ClientAttendance;

function montar(atendimento: ClientAttendance, marca?: MarcaDoSegundo) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return renderWithProviders(
    <QueryClientProvider client={client}>
      <CardDeOutroAtendimento atendimento={atendimento} agoraMs={Date.now()} marca={marca} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ accessToken: 'tok' } as never);
});

it('na fila: pergunta ao servidor a espera daquele atendimento e mostra a hora', async () => {
  espera.mockResolvedValue({ data: { estimatedWaitingTime: 90, position: 3 } });
  const antes = Date.now();
  const { getByText, getByTestId } = montar(corte);
  expect(getByText('Corte')).toBeTruthy();
  expect(getByText('Na fila')).toBeTruthy();
  expect(getByText('Barbearia do Ricardo')).toBeTruthy();
  expect(getByText('Calculando...')).toBeTruthy();
  await waitFor(() => expect(getByTestId('outro-atendimento-horario-b1')).toHaveTextContent(/^Hoje às \d{2}:\d{2}$/));
  // O minuto pode virar durante o teste: vale o de antes ou o de agora.
  const horas = [antes, Date.now()].map((t) => `Hoje às ${formatClockTime(new Date(t + 90 * 60000))}`);
  expect(horas).toContain(getByTestId('outro-atendimento-horario-b1').props.children);
  expect(espera).toHaveBeenCalledWith('b1', 'u1', 'tok');
});

it('em atendimento: não pergunta a espera; sem o nome da loja, omite', async () => {
  const inicio = new Date(Date.now() - 5 * 60000);
  const { getByText, queryByText } = montar({ ...corte, status: 'IN_PROGRESS', startTime: inicio.toISOString(), establishmentName: null });
  expect(getByText('Em atendimento')).toBeTruthy();
  expect(getByText(`Termina por volta de ${formatClockTime(new Date(inicio.getTime() + 30 * 60000))}`)).toBeTruthy();
  expect(queryByText('Barbearia do Ricardo')).toBeNull();
  expect(espera).not.toHaveBeenCalled();
});

it('mantido: o estado muda e a hora leva a multa; troca pedida: sem a hora (mockup ⑤ e ⑦)', async () => {
  espera.mockResolvedValue({ data: { estimatedWaitingTime: 90, position: 3 } });
  const mantido = montar(corte, { estado: 'Mantido', linha: 'atraso ou desistência têm multa', semHorario: false });
  expect(mantido.getByText('Mantido')).toBeTruthy();
  expect(mantido.queryByText('Na fila')).toBeNull();
  await waitFor(() =>
    expect(mantido.getByTestId('outro-atendimento-horario-b1')).toHaveTextContent(/^Hoje às \d{2}:\d{2} · atraso ou desistência têm multa$/),
  );
  mantido.unmount();
  const troca = montar(corte, { estado: 'Troca pedida', linha: 'Esperando alguém aceitar a troca', semHorario: true });
  expect(troca.getByText('Troca pedida')).toBeTruthy();
  expect(troca.getByTestId('outro-atendimento-horario-b1')).toHaveTextContent('Esperando alguém aceitar a troca');
});
