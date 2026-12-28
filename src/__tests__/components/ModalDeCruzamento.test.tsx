import { Alert } from 'react-native';
import { act, fireEvent, waitFor } from '@testing-library/react-native';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { renderWithProviders } from '../utils/renderWithProviders';
import { ModalDeCruzamento } from '@components/ModalDeCruzamento';
import { mostrarCruzamento } from '@utils/mostrarCruzamento';
import { useAuthStore } from '@stores/authStore';
import { useCruzamentoStore } from '@stores/cruzamentoStore';
import { useQueueStore } from '@stores/queueStore';

// cliente-em-duas-lojas (DEC-599, mockup ③, ④ e ⑥).
const mockPares = jest.fn();
const mockManter = jest.fn();
jest.mock('@services/cruzamentoService', () => ({
  cruzamentoService: { pares: (...a: unknown[]) => mockPares(...a), manter: (...a: unknown[]) => mockManter(...a) },
}));
const mockAgenda = jest.fn();
const mockMudar = jest.fn();
const mockCancelarAgendamento = jest.fn();
jest.mock('@services/intentionsService', () => ({
  intentionsService: {
    getPublicAgenda: (...a: unknown[]) => mockAgenda(...a),
    update: (...a: unknown[]) => mockMudar(...a),
    cancel: (...a: unknown[]) => mockCancelarAgendamento(...a),
  },
}));
const mockFinal = jest.fn();
const mockCancelar = jest.fn();
jest.mock('@services/attendanceService', () => ({
  attendanceService: { moveToEnd: (...a: unknown[]) => mockFinal(...a), cancel: (...a: unknown[]) => mockCancelar(...a) },
}));
const mockHoras = jest.fn();
jest.mock('@services/establishmentService', () => ({ establishmentService: { getHours: (...a: unknown[]) => mockHoras(...a) } }));
const mockEspera = jest.fn();
jest.mock('@services/queueService', () => ({ queueService: { getWaitTime: (...a: unknown[]) => mockEspera(...a) } }));
const mockTroca = jest.fn();
jest.mock('@services/swapOfferService', () => ({ swapOfferService: { create: (...a: unknown[]) => mockTroca(...a) } }));
jest.setTimeout(90000);

const amanha = (h: number, m: number) => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};
const par = (status: string) => ({
  first: { attendanceId: 'a', establishmentName: 'Studio Bella', professionalName: 'Ana', services: [{ customName: 'Manicure', estimatedMinutes: 80 }], status: 'SCHEDULED', expectedStart: amanha(14, 0), expectedEnd: amanha(15, 50) },
  second: { attendanceId: 'b', establishmentId: 'e2', establishmentName: 'Barbearia', professionalId: 'p2', professionalName: 'Ricardo', services: [{ customName: 'Corte', estimatedMinutes: 30 }], status, expectedStart: amanha(15, 30), expectedEnd: amanha(16, 0) },
  kept: false,
  canRequestSwap: false,
});

// No App ele fica dentro do provedor das consultas: ao resolver o cruzamento, as listas sao buscadas de novo.
const montar = () =>
  renderWithProviders(
    <QueryClientProvider client={new QueryClient()}>
      <ModalDeCruzamento />
    </QueryClientProvider>,
  );
const doPar = () => useCruzamentoStore.getState().par;
let alerta: jest.SpyInstance;

async function abrir(status = 'INTENTION', canRequestSwap = false) {
  const tela = montar();
  mockPares.mockResolvedValue({ data: { pairs: [{ ...par(status), canRequestSwap }] } });
  await act(async () => {
    await mostrarCruzamento(['a', 'b']);
  });
  return tela;
}

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ accessToken: 'tk', user: { id: 'u1', email: 'x', roles: [] } });
  useQueueStore.setState({ activeQueue: null });
  act(() => useCruzamentoStore.getState().fechar());
  alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => alerta.mockRestore());

describe('ModalDeCruzamento', () => {
  it('sem par, sem sessão ou sem rede, nada abre', async () => {
    const tela = montar();
    mockPares.mockRejectedValue(new Error('sem rede'));
    await act(async () => { await mostrarCruzamento([]); });
    mockPares.mockResolvedValue({ data: { pairs: [] } });
    await act(async () => { await mostrarCruzamento([]); });
    mockPares.mockClear();
    useAuthStore.setState({ accessToken: null });
    await act(async () => { await mostrarCruzamento([]); });
    expect(mockPares).not.toHaveBeenCalled();
    expect(tela.queryByTestId('cruzamento-aviso')).toBeNull();
  });

  it('o aviso tem o texto e as saídas do mockup', async () => {
    const tela = await abrir();
    expect(tela.getByText('Seus horários podem se cruzar')).toBeTruthy();
    expect(tela.getByText(/^Manicure deve terminar às 15:50, e Corte é às 15:30\./)).toBeTruthy();
    for (const t of ['Mudar o horário', 'Manter os dois', 'Desistir de Corte']) expect(tela.getByText(t)).toBeTruthy();
    expect(tela.queryByText('Ir para o final da fila')).toBeNull();
  });

  it('já chamado e atrasado: só manter, porque o servidor recusa sair ou ir para o final', async () => {
    const tela = await abrir('LATE');
    expect(tela.getByTestId('cruzamento-manter')).toBeTruthy();
    for (const b of ['mudar', 'final', 'desistir']) expect(tela.queryByTestId(`cruzamento-${b}`)).toBeNull();
    expect(tela.queryByText(/você não paga multa/)).toBeNull();
  });

  it.each(['cruzamento-manter', 'cruzamento-x'])('%s guarda a escolha e fecha', async (botao) => {
    mockManter.mockResolvedValue({});
    const tela = await abrir();
    fireEvent.press(tela.getByTestId(botao));
    await waitFor(() => expect(doPar()).toBeNull());
    expect(mockManter).toHaveBeenCalledWith(expect.objectContaining({ kept: false }), 'tk');
  });

  it('manter: já não cruzam, fecha sem erro; outra falha avisa e continua aberto', async () => {
    const tela = await abrir();
    mockManter.mockRejectedValueOnce(new Error('sem rede'));
    fireEvent.press(tela.getByTestId('cruzamento-manter'));
    await waitFor(() => expect(alerta).toHaveBeenCalledTimes(1));
    expect(doPar()).not.toBeNull();
    mockManter.mockRejectedValueOnce({ response: { status: 409, data: { code: 'OVERLAP_NOT_FOUND' } } });
    fireEvent.press(tela.getByTestId('cruzamento-manter'));
    await waitFor(() => expect(doPar()).toBeNull());
    expect(alerta).toHaveBeenCalledTimes(1);
  });

  it('mudar o horário: só os livres depois do primeiro; o toque muda', async () => {
    const dia = new Date(amanha(12, 0));
    const date = `${dia.getFullYear()}-${String(dia.getMonth() + 1).padStart(2, '0')}-${String(dia.getDate()).padStart(2, '0')}`;
    const loja = { configured: true, weekly: [], exceptions: [], upcoming: [{ date, closed: false, opens: '09:00', closes: '18:00' }] };
    mockAgenda.mockResolvedValue({ data: null });
    mockHoras.mockResolvedValue({ data: loja });
    mockMudar.mockResolvedValue({ data: {} });
    const tela = await abrir();
    fireEvent.press(tela.getByTestId('cruzamento-mudar'));
    expect(await tela.findByText('Corte · Ricardo, depois das 15:50')).toBeTruthy();
    expect(tela.queryByTestId('cruzamento-horario-15:30')).toBeNull();
    fireEvent.press(tela.getByTestId('cruzamento-horario-16:00'));
    await waitFor(() => expect(doPar()).toBeNull());
    expect(mockMudar).toHaveBeenCalledWith('b', { desiredTime: amanha(16, 0) }, 'tk');
  });

  it('sem horário livre depois do primeiro, diz isso; o X volta ao aviso sem manter', async () => {
    mockAgenda.mockResolvedValue({ data: null });
    mockHoras.mockResolvedValue({ data: null });
    const tela = await abrir();
    fireEvent.press(tela.getByTestId('cruzamento-mudar'));
    expect(await tela.findByText('Não há horário livre neste dia depois das 15:50.')).toBeTruthy();
    fireEvent.press(tela.getByTestId('cruzamento-x'));
    expect(tela.getByTestId('cruzamento-aviso')).toBeTruthy();
    expect(mockManter).not.toHaveBeenCalled();
  });

  it('quem está na fila vai para o final, e a fila guardada recebe a espera nova', async () => {
    const reanchorQueue = jest.fn().mockResolvedValue(undefined);
    useQueueStore.setState({ activeQueue: { attendanceId: 'b' } as never, reanchorQueue });
    mockFinal.mockResolvedValue({ data: {} });
    mockEspera.mockResolvedValue({ data: { estimatedWaitingTime: 70 } });
    const tela = await abrir('SCHEDULED');
    expect(tela.queryByTestId('cruzamento-mudar')).toBeNull();
    fireEvent.press(tela.getByTestId('cruzamento-final'));
    await waitFor(() => expect(doPar()).toBeNull());
    expect(mockFinal).toHaveBeenCalledWith('b', 'tk');
    expect(reanchorQueue).toHaveBeenCalledWith(70);
  });

  it('desistir pergunta antes; "Voltar" não sai, "Desistir" cancela o agendamento', async () => {
    mockCancelarAgendamento.mockResolvedValue({});
    const tela = await abrir();
    fireEvent.press(tela.getByTestId('cruzamento-desistir'));
    expect(tela.getByText('Desistir de Corte?')).toBeTruthy();
    expect(tela.getByText('Você sai do horário em Barbearia, sem multa.')).toBeTruthy();
    fireEvent.press(tela.getByTestId('cruzamento-voltar'));
    expect(mockCancelarAgendamento).not.toHaveBeenCalled();
    fireEvent.press(tela.getByTestId('cruzamento-desistir'));
    fireEvent.press(tela.getByTestId('cruzamento-desistir-sim'));
    await waitFor(() => expect(doPar()).toBeNull());
    expect(mockCancelarAgendamento).toHaveBeenCalledWith('b', 'tk');
  });

  it('desistir de quem está na fila limpa a fila guardada', async () => {
    const leaveQueue = jest.fn().mockResolvedValue(undefined);
    useQueueStore.setState({ activeQueue: { attendanceId: 'b' } as never, leaveQueue });
    mockCancelar.mockResolvedValue({ data: {} });
    const tela = await abrir('SCHEDULED');
    fireEvent.press(tela.getByTestId('cruzamento-desistir'));
    fireEvent.press(tela.getByTestId('cruzamento-desistir-sim'));
    await waitFor(() => expect(leaveQueue).toHaveBeenCalled());
    expect(mockCancelar).toHaveBeenCalledWith('b', 'tk');
  });

  it('já não cruzam e há multa: ninguém sai nem paga sem saber', async () => {
    mockCancelarAgendamento.mockRejectedValue({ response: { status: 409, data: { code: 'EXIT_PENALTY_NOT_ACKNOWLEDGED' } } });
    const tela = await abrir();
    fireEvent.press(tela.getByTestId('cruzamento-desistir'));
    fireEvent.press(tela.getByTestId('cruzamento-desistir-sim'));
    await waitFor(() => expect(alerta).toHaveBeenCalledWith('Desistir', expect.stringContaining('Você continua com os dois')));
    expect(doPar()).toBeNull();
  });

  it('na cadeira do primeiro: a saída é pedir a troca, com quem está depois (mockup ⑦)', async () => {
    mockTroca.mockResolvedValue({ data: {} });
    const tela = await abrir('SCHEDULED', true);
    expect(tela.getByText('Peça uma troca em Corte')).toBeTruthy();
    expect(tela.queryByTestId('cruzamento-final')).toBeNull();
    for (const t of ['Manter os dois', 'Desistir de Corte']) expect(tela.getByText(t)).toBeTruthy();
    fireEvent.press(tela.getByTestId('cruzamento-pedir-troca'));
    await waitFor(() => expect(doPar()).toBeNull());
    expect(mockTroca).toHaveBeenCalledWith({ attendanceId: 'b', direction: 'LATER' }, 'tk');
    expect(mockManter).not.toHaveBeenCalled();
  });

  it('a troca que o servidor recusa avisa, e o aviso continua aberto', async () => {
    mockTroca.mockRejectedValue({ response: { status: 422, data: { code: 'QUEUE_SWAP_OFFER_NOT_ALLOWED' } } });
    const tela = await abrir('SCHEDULED', true);
    fireEvent.press(tela.getByTestId('cruzamento-pedir-troca'));
    await waitFor(() => expect(alerta).toHaveBeenCalledWith('Pedir troca', 'A troca só vale enquanto você está aguardando na fila.'));
    expect(doPar()).not.toBeNull();
  });
});
