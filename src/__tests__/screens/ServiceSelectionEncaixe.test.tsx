import { Alert } from 'react-native';
import { act, fireEvent, waitFor } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { ServiceSelection } from '@screens/ServiceSelection';
import { useAuthStore } from '@stores/authStore';
import { comFuso } from '@domain/queue/horarioDoCorte';

// encaixe-sem-a-fila (varredura 12) e o envio do encaixe pela tela, que nenhum teste percorria (dinheiro): o valor, o
// horario, quantos estao na frente, o toque duplo e a recusa.

// 16:00 de hoje; os clientes da fila comecam antes e depois.
const mockHorario = new Date(new Date().setHours(16, 0, 0, 0));
const as = (h: number, m = 0) => new Date(new Date(mockHorario).setHours(h, m)).toISOString();

const mockGetQueue = jest.fn();
const mockCriar = jest.fn();

jest.mock('@hooks/useFusoDaLoja', () => ({ useFusoDaLoja: () => undefined }));
jest.mock('expo-secure-store');
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@hooks/useMeusCupons', () => ({ useMeusCupons: () => [] }));
jest.mock('@hooks/useTabBarInset', () => ({ useTabBarInset: () => 0 }));
jest.mock('@hooks/useRecursos', () => ({ useRecurso: () => true }));
jest.mock('@hooks/useVagas', () => ({
  useMudarMonitoramentoDeVaga: () => ({ pedir: { mutateAsync: jest.fn() }, pedirGrupo: { mutateAsync: jest.fn() } }),
}));
jest.mock('@hooks/useEstablishments', () => ({ useSnapshotDaLoja: () => undefined }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
  useRoute: () => ({
    params: { professionalId: 'p1', professionalName: 'Carlos', establishmentId: 'e1', establishmentName: 'Barbearia', estimatedWaitMinutes: 90 },
  }),
}));
jest.mock('@services/establishmentService', () => ({
  establishmentService: {
    getServiceItemsByProfessional: jest.fn(() =>
      Promise.resolve({ data: [{ id: 's1', customName: 'Corte', price: 30, weeklyAverageDurationInMinutes: 30 }] }),
    ),
  },
}));
jest.mock('@services/penaltyService', () => ({
  penaltyService: { listPending: jest.fn(() => Promise.resolve({ data: { total: 0, penalties: [] } })) },
}));
jest.mock('@services/paymentService', () => ({
  paymentService: { pendentes: jest.fn(() => Promise.resolve({ data: { count: 0, total: 0, items: [] } })) },
}));
jest.mock('@services/queueService', () => ({ queueService: { getQueue: (...a: unknown[]) => mockGetQueue(...a) } }));
jest.mock('@services/encaixeService', () => ({ encaixeService: { criar: (...a: unknown[]) => mockCriar(...a) } }));
// A janela de agendar tem os proprios testes: aqui, so o horario ocupado que ela devolve.
jest.mock('@components/ScheduleModal', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable } = require('react-native');
  return {
    ScheduleModal: ({ encaixe }: { encaixe?: { onPedir: (h: Date) => void } }) =>
      encaixe ? <Pressable testID="ocupado-16" onPress={() => encaixe.onPedir(mockHorario)} /> : null,
  };
});

jest.setTimeout(90000);

let alerta: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  useAuthStore.setState({ isAuthenticated: true, accessToken: 'tok' });
  mockCriar.mockResolvedValue({ data: { id: 'f1' } });
  mockGetQueue.mockResolvedValue({
    data: {
      attendancesInQueue: [
        { id: 'a', status: 'IN_PROGRESS', scheduledTime: as(14) },
        { id: 'b', status: 'SCHEDULED', scheduledTime: as(15) },
        { id: 'c', status: 'SCHEDULED', scheduledTime: as(15, 30) },
        { id: 'd', status: 'SCHEDULED', scheduledTime: as(17) },
      ],
    },
  });
});

afterEach(() => alerta.mockRestore());

async function abrirPedido() {
  const tela = renderWithProviders(<ServiceSelection />);
  fireEvent.press(await tela.findByTestId('service-s1', {}, { timeout: 15000 }));
  fireEvent.press(tela.getByTestId('ocupado-16'));
  fireEvent.press(await tela.findByTestId('encaixe-sugestao-10'));
  return tela;
}

describe('ServiceSelection — pedir encaixe', () => {
  it('manda o serviço, o horário, o valor e quantos estão na frente; depois avisa', async () => {
    const tela = await abrirPedido();
    await act(async () => {
      fireEvent.press(tela.getByTestId('encaixe-enviar'));
    });
    expect(mockCriar).toHaveBeenCalledTimes(1);
    expect(mockCriar).toHaveBeenCalledWith(
      { professional_id: 'p1', service_item_ids: ['s1'], ahead_count: 2, desired_time: comFuso(mockHorario), extra: 10 },
      'tok',
    );
    expect(alerta).toHaveBeenCalledWith('Pedido de encaixe enviado', expect.any(String));
  });

  it('a leitura da fila falhou: o pedido não sai, e a pessoa fica sabendo', async () => {
    mockGetQueue.mockRejectedValue(new Error('Network Error'));
    const tela = await abrirPedido();
    await act(async () => {
      fireEvent.press(tela.getByTestId('encaixe-enviar'));
    });
    expect(mockCriar).not.toHaveBeenCalled();
    expect(alerta).toHaveBeenCalledWith('Encaixe', 'Não foi possível enviar o pedido. Tente de novo.');
    // A janela continua aberta, com o valor, para tentar de novo.
    expect(tela.getByTestId('encaixe-valor').props.value).toBe('10');
  });

  it('dois toques mandam um pedido só', async () => {
    let responder!: (v: unknown) => void;
    mockCriar.mockReturnValue(new Promise((r) => { responder = r; }));
    const tela = await abrirPedido();
    await act(async () => {
      fireEvent.press(tela.getByTestId('encaixe-enviar'));
    });
    await waitFor(() => expect(mockCriar).toHaveBeenCalledTimes(1));
    fireEvent.press(tela.getByTestId('encaixe-enviar'));
    await act(async () => responder({ data: { id: 'f1' } }));
    expect(mockCriar).toHaveBeenCalledTimes(1);
  });

  it('recusado: diz o motivo do código', async () => {
    mockCriar.mockRejectedValue({ response: { data: { code: 'FIT_IN_ALREADY_OPEN' } } });
    const tela = await abrirPedido();
    await act(async () => {
      fireEvent.press(tela.getByTestId('encaixe-enviar'));
    });
    expect(alerta).toHaveBeenCalledWith('Encaixe', expect.stringMatching(/^Você já tem um pedido de encaixe aberto/));
  });
});
