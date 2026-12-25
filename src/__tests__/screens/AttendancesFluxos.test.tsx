import { Alert, StyleSheet } from 'react-native';
import { act, fireEvent, waitFor } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { Attendances } from '@screens/Attendances';
import { useClientAttendances } from '@hooks/useAttendances';
import { useQueueCountdown } from '@hooks/useQueueCountdown';

// cobertura-98 (08/10): Atendimentos — o card da fila viva em cada estado, os
// pedidos de troca e os agendamentos com o cancelar, o detalhe e o avaliar.

const mockParentNavigate = jest.fn();
const mockNavigate = jest.fn();
const mockRefetch = jest.fn();
const mockRefetchIntentions = jest.fn();
const mockRefetchOffers = jest.fn();
const mockRemovePending = jest.fn();
const mockCancelIntention = jest.fn();
const mockCancelSwap = jest.fn();
const mockJoin = jest.fn();
let mockIntentions: unknown[] | undefined = [];
// ver-meus-agendamentos (CLI-30): o filtro padrão mostra os próximos 30 dias; as datas são relativas a hoje.
const daqui = (min: number) => new Date(Date.now() + min * 60_000).toISOString();
const DOIS_DIAS = 2 * 24 * 60;
let mockPending: unknown[] = [];
let mockRouteParams: Record<string, unknown> | undefined;
const mockSetParams = jest.fn();

// posthog-no-app (DEC-501): o que a tela manda medir; o envio tem teste próprio (medicao.test.ts).
const mockMedir = jest.fn();
jest.mock('@services/medicao', () => ({
  ...jest.requireActual('@services/medicao'),
  medir: (...a: unknown[]) => mockMedir(...a),
}));
jest.mock('expo-secure-store');
// pedir-encaixe (CLI-25): o card do encaixe tem o proprio teste (CartoesDeEncaixe.test).
jest.mock('@components/CartoesDeEncaixe', () => ({ CartoesDeEncaixe: () => null }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate, setParams: mockSetParams, getParent: () => ({ navigate: mockParentNavigate }) }),
  useRoute: () => ({ params: mockRouteParams }),
  useFocusEffect: (cb: () => void) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { useEffect } = require('react');
    useEffect(() => {
      cb();
    }, [cb]);
  },
  useScrollToTop: jest.fn(),
}));
jest.mock('@hooks/useAttendances', () => ({ useClientAttendances: jest.fn() }));
let mockPendentes: unknown[] | undefined;
const mockRefetchPendentes = jest.fn();
jest.mock('@hooks/usePagamentosPendentes', () => ({
  usePagamentosPendentes: () => ({ data: mockPendentes, refetch: mockRefetchPendentes }),
}));
let mockMultas: unknown;
const mockRefetchMultas = jest.fn();
jest.mock('@hooks/useMultasPendentes', () => ({
  useMultasPendentes: () => ({ data: mockMultas, refetch: mockRefetchMultas }),
}));
jest.mock('@hooks/useIntentions', () => ({
  useClientIntentions: () => ({ data: { intentions: mockIntentions }, refetch: mockRefetchIntentions }),
}));
jest.mock('@hooks/useMostraPosicao', () => ({ useMostraPosicao: () => true }));
jest.mock('@hooks/useQueueCountdown', () => ({ useQueueCountdown: jest.fn() }));
jest.mock('@hooks/useOutOfQueueSwap', () => ({
  useOutOfQueueSwap: () => ({ pending: mockPending, refetchMyOffers: mockRefetchOffers }),
}));
jest.mock('@hooks/usePilulaDeTopo', () => ({
  usePilulaDeTopo: () => ({ visivel: true, onScroll: jest.fn(), onLayout: jest.fn() }),
}));
jest.mock('@components/PilulaVoltarAoTopo', () => {
  const { Text } = jest.requireActual('react-native');
  return { PilulaVoltarAoTopo: ({ onPress }: { onPress: () => void }) => <Text onPress={onPress}>pilula</Text> };
});
jest.mock('@services/intentionsService', () => ({
  intentionsService: { cancel: (...a: unknown[]) => mockCancelIntention(...a) },
}));
jest.mock('@services/swapOfferService', () => ({
  swapOfferService: { cancel: (...a: unknown[]) => mockCancelSwap(...a) },
}));
let mockAguardando: unknown[] = [];
const mockRefetchAguardando = jest.fn();
const mockCancelarPedido = jest.fn();
const mockRemoverGuardado = jest.fn();
let mockGuardados: unknown[] = [];
jest.mock('@hooks/usePedidosAguardando', () => ({
  usePedidosAguardando: () => ({ data: mockAguardando, refetch: mockRefetchAguardando }),
}));
jest.mock('@services/cutRequestService', () => ({
  cutRequestService: { cancelar: (...a: unknown[]) => mockCancelarPedido(...a) },
}));
jest.mock('@stores/pedidoDeCorteStore', () => ({
  usePedidoDeCorteStore: (sel: (s: unknown) => unknown) =>
    sel({ pedidos: mockGuardados, remover: (...a: unknown[]) => mockRemoverGuardado(...a) }),
}));
jest.mock('@stores/authStore', () => ({
  useAuthStore: (sel: (s: unknown) => unknown) => sel({ accessToken: 'tk' }),
}));
jest.mock('@stores/ratedStore', () => ({ useRatedStore: (sel: (s: unknown) => unknown) => sel({ ids: [] }) }));
jest.mock('@stores/pendingSwapStore', () => ({
  usePendingSwapStore: (sel: (s: unknown) => unknown) => sel({ removePending: (...a: unknown[]) => mockRemovePending(...a) }),
}));
jest.mock('@stores/queueStore', () => {
  const useQueueStore = (sel: (s: unknown) => unknown) => sel({ leaveQueue: jest.fn() });
  useQueueStore.getState = () => ({ joinQueue: mockJoin });
  return { useQueueStore };
});
jest.mock('@components/AttendanceDetailModal', () => {
  const { Text, View } = jest.requireActual('react-native');
  return {
    AttendanceDetailModal: (p: { attendance: unknown; onClose: () => void; onVerProfissional: () => void; onRate: () => void }) =>
      p.attendance ? (
        <View>
          <Text onPress={p.onVerProfissional}>detalhe-ver-profissional</Text>
          <Text onPress={p.onRate}>detalhe-avaliar</Text>
          <Text onPress={p.onClose}>detalhe-fechar</Text>
        </View>
      ) : null,
  };
});
jest.mock('@components/RatingModal', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    RatingModal: (p: { visible: boolean; professionalName?: string; onClose: () => void }) =>
      p.visible ? <Text onPress={p.onClose}>{`avaliar-${p.professionalName}`}</Text> : null,
  };
});

const mockHistory = useClientAttendances as jest.Mock;
const mockCountdown = useQueueCountdown as jest.Mock;

const FILA = {
  attendanceId: 'a1',
  professionalId: 'p1',
  professionalName: 'Carlos',
  establishmentId: 'e1',
  establishmentName: 'Barbearia',
  estimatedMinutes: 15,
};
const REALIZADO = {
  id: 'r1',
  professionalId: 'p1',
  professionalName: 'Carlos',
  establishmentId: 'e1',
  establishmentName: 'Barbearia',
  status: 'FINISHED',
  scheduledTime: '2026-09-19T14:00:00Z',
  services: [],
  totalValue: 30,
};

function contagem(over: Record<string, unknown> = {}) {
  mockCountdown.mockReturnValue({
    activeQueue: FILA,
    remaining: 15,
    isInQueue: true,
    isBeingAttended: false,
    isPaused: false,
    isLate: false,
    ...over,
  });
}

function historico(data: unknown[] = [], isLoading = false) {
  mockHistory.mockReturnValue({ data, isLoading, refetch: mockRefetch, isRefetching: false });
}

let alertSpy: jest.SpyInstance;

async function tocarNoAlerta(texto: string) {
  const chamadas = alertSpy.mock.calls;
  const botoes = chamadas[chamadas.length - 1][2] as { text: string; onPress?: () => unknown }[];
  const botao = botoes.find((b) => b.text === texto);
  if (!botao) throw new Error(`Alert sem o botão "${texto}"`);
  await act(async () => {
    await botao.onPress?.();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockIntentions = [];
  mockPending = [];
  mockRouteParams = undefined;
  mockPendentes = undefined;
  mockMultas = null;
  mockCancelIntention.mockResolvedValue({});
  mockCancelSwap.mockResolvedValue({});
  mockRemovePending.mockResolvedValue(undefined);
  mockAguardando = [];
  mockGuardados = [];
  mockCancelarPedido.mockResolvedValue({});
  mockRemoverGuardado.mockResolvedValue(undefined);
  contagem();
  historico();
});

// multas-no-relatorio (André, 22/10): a multa pendente aparece em Atendimentos
// desde o começo, com a regra de quando é cobrada (DEC-93).
describe('Atendimentos — multas pendentes', () => {
  it('lista cada multa com a origem e diz que vai junto do próximo corte', () => {
    mockMultas = {
      total: 3,
      penalties: [{ penaltyId: 'm1', type: 'LATE_CANCEL', amount: 3, originProfessionalName: 'Carlos', originDate: '2026-10-20T10:00:00Z' }],
    };
    const { getByTestId, getByText } = renderWithProviders(<Attendances />);
    expect(getByTestId('multas-em-atendimentos')).toBeTruthy();
    expect(getByText(/Multas pendentes · R\$ 3,00/)).toBeTruthy();
    expect(getByText(/Saiu da fila · Carlos/)).toBeTruthy();
    expect(getByText('Cobradas junto do seu próximo atendimento.')).toBeTruthy();
    expect(mockRefetchMultas).toHaveBeenCalled();
  });

  // faixa-de-multa-clicavel (André, 22/10): a multa abre o atendimento que a gerou.
  it('tocar na multa abre o atendimento de origem; sem ele no histórico, não é toque', () => {
    historico([{ ...REALIZADO, id: 'orig1' }]);
    mockMultas = {
      total: 8,
      penalties: [
        { penaltyId: 'm1', type: 'LATE_CANCEL', amount: 3, originAttendanceId: 'orig1' },
        { penaltyId: 'm2', type: 'NO_SHOW', amount: 5, originAttendanceId: 'fora-do-historico' },
      ],
    };
    const { getByTestId, getByText, queryByText } = renderWithProviders(<Attendances />);
    expect(queryByText('detalhe-fechar')).toBeNull();
    fireEvent.press(getByTestId('multa-m2'));
    expect(queryByText('detalhe-fechar')).toBeNull();
    fireEvent.press(getByTestId('multa-m1'));
    expect(getByText('detalhe-fechar')).toBeTruthy();
  });

  // multas-teste-x-app (DEC-175): as duas partes só quando ambas são maiores que zero.
  it('com multa do teste e do app, mostra as duas partes; com uma só, não', () => {
    mockMultas = {
      total: 10, testTotal: 5, appTotal: 5,
      penalties: [
        { penaltyId: 'm1', type: 'LATE_CANCEL', amount: 5, testPeriod: true },
        { penaltyId: 'm2', type: 'NO_SHOW', amount: 5, testPeriod: false },
      ],
    };
    const primeira = renderWithProviders(<Attendances />);
    expect(primeira.getByTestId('multas-teste-x-app').props.children).toBe(
      'Do período de teste R$ 5,00 · Cobradas pelo app R$ 5,00',
    );
    primeira.unmount();
    mockMultas = { total: 5, testTotal: 5, appTotal: 0, penalties: [{ penaltyId: 'm1', type: 'LATE_CANCEL', amount: 5, testPeriod: true }] };
    const segunda = renderWithProviders(<Attendances />);
    expect(segunda.queryByTestId('multas-teste-x-app')).toBeNull();
  });

  it('sem multa, o bloco não aparece', () => {
    const { queryByTestId } = renderWithProviders(<Attendances />);
    expect(queryByTestId('multas-em-atendimentos')).toBeNull();
  });
});

describe('Atendimentos — a fila viva', () => {
  it('ao focar, atualiza o histórico, os agendamentos, os pagamentos, as multas e os pedidos', () => {
    renderWithProviders(<Attendances />);
    for (const buscar of [mockRefetch, mockRefetchIntentions, mockRefetchPendentes, mockRefetchMultas, mockRefetchAguardando]) {
      expect(buscar).toHaveBeenCalled();
    }
  });

  it('mostra a espera e o toque abre a fila', () => {
    const { getByText } = renderWithProviders(<Attendances />);
    expect(getByText('15 min')).toBeTruthy();
    fireEvent.press(getByText('Barbearia'));
    expect(mockParentNavigate).toHaveBeenCalledTimes(1);
    expect(mockParentNavigate).toHaveBeenCalledWith('homeTab', {
      screen: 'queueStatus',
      pop: true,
      params: {
        professionalId: 'p1',
        establishmentId: 'e1',
        professionalName: 'Carlos',
        establishmentName: 'Barbearia',
        estimatedWaitMinutes: 15,
      },
    });
  });

  // Cada estado mostra só o seu texto, no card que abre a fila.
  const TEXTOS = ['Em atendimento', 'Pausado', 'Você foi chamado', 'Calculando...', '15 min', 'Nenhum atendimento em andamento'];
  it.each([
    ['em atendimento', { isBeingAttended: true, isInQueue: false }, 'Em atendimento'],
    ['pausado, fora da espera', { isPaused: true, isInQueue: false }, 'Pausado'],
    ['atrasado', { isLate: true, isInQueue: false }, 'Você foi chamado'],
    ['sem previsão', { remaining: null }, 'Calculando...'],
  ])('%s: mostra só o texto do estado, e o toque abre a fila', (_nome, estado, texto) => {
    contagem(estado);
    const { queryByText, getByText } = renderWithProviders(<Attendances />);
    expect(TEXTOS.filter((t) => queryByText(t))).toEqual([texto]);
    fireEvent.press(getByText('Barbearia'));
    expect(mockParentNavigate).toHaveBeenCalledWith('homeTab', expect.objectContaining({ screen: 'queueStatus' }));
  });

  it('fila que já acabou no aparelho: nenhum atendimento em andamento', () => {
    contagem({ activeQueue: { ...FILA, status: 'FINISHED' }, isInQueue: false });
    const { queryByText } = renderWithProviders(<Attendances />);
    expect(TEXTOS.filter((t) => queryByText(t))).toEqual(['Nenhum atendimento em andamento']);
    expect(queryByText('Barbearia')).toBeNull();
  });

  it('carregando o histórico não diz que está vazio; carregado sem nada, diz', () => {
    historico([], true);
    const carregando = renderWithProviders(<Attendances />);
    expect(carregando.getByText('REALIZADOS')).toBeTruthy();
    expect(carregando.queryByText('Nenhum atendimento realizado ainda')).toBeNull();
    carregando.unmount();
    historico([]);
    expect(renderWithProviders(<Attendances />).getByText('Nenhum atendimento realizado ainda')).toBeTruthy();
  });

  it('a pílula volta ao topo', () => {
    const { getByText } = renderWithProviders(<Attendances />);
    expect(() => fireEvent.press(getByText('pilula'))).not.toThrow();
  });
});

describe('Atendimentos — pedido de troca de fora da fila', () => {
  beforeEach(() => {
    mockPending = [{ offerId: 'o1', professionalName: 'Ana', establishmentName: 'Studio' }];
  });

  it('cancelar pergunta e cancela', async () => {
    const { getByText } = renderWithProviders(<Attendances />);
    expect(getByText('Aguardando alguém da fila ceder o lugar')).toBeTruthy();
    fireEvent.press(getByText('Cancelar'));
    await tocarNoAlerta('Cancelar pedido');
    expect(mockCancelSwap).toHaveBeenCalledWith('o1', 'tk');
    expect(mockRemovePending).toHaveBeenCalledWith('o1');
    expect(mockRefetchOffers).toHaveBeenCalled();
  });

  // 409 SWAP_UNAVAILABLE (DEC-282): o pedido já encerrou no servidor.
  it.each([422, 404, 409])('já fechado (%i) some da lista do mesmo jeito, sem erro', async (status) => {
    mockCancelSwap.mockRejectedValue({ response: { status } });
    const { getByText } = renderWithProviders(<Attendances />);
    fireEvent.press(getByText('Cancelar'));
    await tocarNoAlerta('Cancelar pedido');
    expect(mockRemovePending).toHaveBeenCalledWith('o1');
    expect(mockRefetchOffers).toHaveBeenCalled();
    // Só a pergunta: nenhum aviso de erro depois dela.
    expect(alertSpy).toHaveBeenCalledTimes(1);
  });

  it('outro erro avisa e o pedido continua na lista', async () => {
    mockCancelSwap.mockRejectedValue({ response: { status: 500 } });
    const { getByText } = renderWithProviders(<Attendances />);
    fireEvent.press(getByText('Cancelar'));
    await tocarNoAlerta('Cancelar pedido');
    expect(alertSpy).toHaveBeenLastCalledWith('Erro', 'Não foi possível cancelar o pedido. Tente de novo.');
    expect(mockRemovePending).not.toHaveBeenCalled();
    expect(getByText('Aguardando alguém da fila ceder o lugar')).toBeTruthy();
  });

  it('“Voltar” na pergunta não cancela nada', async () => {
    const { getByText } = renderWithProviders(<Attendances />);
    fireEvent.press(getByText('Cancelar'));
    await tocarNoAlerta('Voltar');
    expect(mockCancelSwap).not.toHaveBeenCalled();
    expect(mockRemovePending).not.toHaveBeenCalled();
  });
});

// agenda-liberada-e-solicitacao (DEC-302): o pedido que espera o profissional
// aparece em "Aguardando" e o cliente cancela sem multa.
describe('Atendimentos — pedidos aguardando', () => {
  beforeEach(() => {
    mockAguardando = [
      { id: 'c1', status: 'PENDING', desired_time: '2030-01-10T15:00:00Z', agenda_requested: true },
    ];
  });

  it('com o pedido feito no aparelho, mostra o profissional, a loja e o horário estimado', () => {
    mockGuardados = [{ id: 'c1', professionalName: 'Ana', establishmentName: 'Studio' }];
    const { getByText, getByTestId } = renderWithProviders(<Attendances />);
    expect(getByText('AGUARDANDO')).toBeTruthy();
    expect(getByText('Ana')).toBeTruthy();
    expect(getByText('Studio')).toBeTruthy();
    expect(getByTestId('aguardando-c1')).toBeTruthy();
    expect(getByText(/^Aguardando resposta · .* \(estimado\)$/)).toBeTruthy();
  });

  it('feito em outro aparelho: título genérico; cancelar pergunta, cancela e atualiza', async () => {
    const { getByText, getByTestId } = renderWithProviders(<Attendances />);
    expect(getByText('Pedido de horário')).toBeTruthy();
    fireEvent.press(getByTestId('cancelar-pedido-c1'));
    expect(alertSpy.mock.calls[alertSpy.mock.calls.length - 1][1]).toBe('Cancelar o pedido para o profissional? Não há multa.');
    await tocarNoAlerta('Cancelar pedido');
    expect(mockCancelarPedido).toHaveBeenCalledWith('c1', 'tk');
    expect(mockRemoverGuardado).toHaveBeenCalledWith('c1');
    expect(mockRefetchAguardando).toHaveBeenCalled();
  });

  it('já respondido (409 CUT_REQUEST_NOT_PENDING): sai do aparelho e avisa', async () => {
    mockCancelarPedido.mockRejectedValue({ response: { status: 409, data: { code: 'CUT_REQUEST_NOT_PENDING' } } });
    const { getByTestId } = renderWithProviders(<Attendances />);
    fireEvent.press(getByTestId('cancelar-pedido-c1'));
    await tocarNoAlerta('Cancelar pedido');
    expect(mockRemoverGuardado).toHaveBeenCalledWith('c1');
    expect(alertSpy).toHaveBeenLastCalledWith('Erro', 'Este pedido já foi respondido ou venceu.');
  });

  it('outro erro avisa e o pedido fica', async () => {
    mockCancelarPedido.mockRejectedValue({ response: { status: 500 } });
    const { getByTestId } = renderWithProviders(<Attendances />);
    fireEvent.press(getByTestId('cancelar-pedido-c1'));
    await tocarNoAlerta('Cancelar pedido');
    expect(mockRemoverGuardado).not.toHaveBeenCalled();
    expect(alertSpy).toHaveBeenLastCalledWith('Erro', 'Não foi possível cancelar o pedido. Tente de novo.');
  });

  it('sem pedido, o bloco não aparece', () => {
    mockAguardando = [];
    const { queryByText } = renderWithProviders(<Attendances />);
    expect(queryByText('AGUARDANDO')).toBeNull();
  });
});

describe('Atendimentos — meus agendamentos', () => {
  beforeEach(() => {
    mockIntentions = [
      {
        id: 'i1',
        desiredTime: daqui(DOIS_DIAS),
        professionalName: 'Bia',
        establishmentName: 'Salão',
        status: 'INTENTION',
        services: [{ customName: 'Corte' }],
        estimatedStartTime: daqui(DOIS_DIAS + 20),
      },
      {
        id: 'i2',
        desiredTime: daqui(DOIS_DIAS + 120),
        professionalName: 'Bia',
        establishmentName: 'Salão',
        status: 'INTENTION',
        services: [],
      },
    ];
  });

  it('cancelar pergunta, cancela e recarrega', async () => {
    const { getAllByText, getByText } = renderWithProviders(<Attendances />);
    expect(getByText('Corte')).toBeTruthy();
    expect(getByText('Salão')).toBeTruthy();
    fireEvent.press(getAllByText('Cancelar')[0]);
    await tocarNoAlerta('Cancelar agendamento');
    expect(mockCancelIntention).toHaveBeenCalledWith('i1', 'tk', undefined);
    expect(mockRefetchIntentions).toHaveBeenCalled();
    expect(mockMedir).toHaveBeenLastCalledWith('desistiu', { de: 'agendamento', multa: 'nao' });
  });

  it('400: já virou fila', async () => {
    mockMedir.mockClear();
    mockCancelIntention.mockRejectedValue({ response: { status: 400 } });
    const { getAllByText } = renderWithProviders(<Attendances />);
    fireEvent.press(getAllByText('Cancelar')[0]);
    await tocarNoAlerta('Cancelar agendamento');
    expect(alertSpy).toHaveBeenLastCalledWith('Erro', 'Este agendamento já virou fila (ou já foi cancelado).');
    expect(mockMedir).not.toHaveBeenCalled();
  });

  it('outro erro: a mensagem do servidor, ou a padrão', async () => {
    mockCancelIntention.mockRejectedValueOnce({ response: { status: 500, data: { message: 'Falhou' } } });
    const { getAllByText } = renderWithProviders(<Attendances />);
    fireEvent.press(getAllByText('Cancelar')[0]);
    await tocarNoAlerta('Cancelar agendamento');
    expect(alertSpy).toHaveBeenLastCalledWith('Erro', 'Falhou');

    mockCancelIntention.mockRejectedValueOnce(new Error('x'));
    fireEvent.press(getAllByText('Cancelar')[0]);
    await tocarNoAlerta('Cancelar agendamento');
    expect(alertSpy).toHaveBeenLastCalledWith('Erro', 'Erro ao cancelar o agendamento');
  });
});

describe('Atendimentos — meus agendamentos: filtros e multa (CLI-30)', () => {
  it('Hoje, 7 dias e 30 dias filtram; vazio diz o período', () => {
    mockIntentions = [
      { id: 'h1', desiredTime: daqui(5), professionalName: 'Ana', establishmentName: 'Salão', status: 'INTENTION', services: [] },
      { id: 'd10', desiredTime: daqui(10 * 24 * 60), professionalName: 'Bia', establishmentName: 'Salão', status: 'INTENTION', services: [] },
    ];
    const { getByTestId, queryByTestId, getByText } = renderWithProviders(<Attendances />);
    expect(getByTestId('cancelar-agendamento-d10')).toBeTruthy();
    fireEvent.press(getByTestId('filtro-agendamentos-SEMANA'));
    expect(queryByTestId('cancelar-agendamento-d10')).toBeNull();
    fireEvent.press(getByTestId('filtro-agendamentos-HOJE'));
    const hojeVazio = queryByTestId('cancelar-agendamento-h1') === null;
    if (hojeVazio) expect(getByText('Nenhum agendamento para hoje.')).toBeTruthy();
    else expect(getByTestId('cancelar-agendamento-h1')).toBeTruthy();
  });

  it('sem agendamento no período: a frase do vazio', () => {
    mockIntentions = [
      { id: 'd10', desiredTime: daqui(10 * 24 * 60), professionalName: 'Bia', establishmentName: 'Salão', status: 'INTENTION', services: [] },
    ];
    const { getByTestId, getByText } = renderWithProviders(<Attendances />);
    fireEvent.press(getByTestId('filtro-agendamentos-SEMANA'));
    expect(getByText('Nenhum agendamento nos próximos 7 dias.')).toBeTruthy();
  });

  it('o Cancelar avisa a multa do servidor; na tolerância, a faixa grátis até', async () => {
    mockIntentions = [
      { id: 'p1', desiredTime: daqui(20), professionalName: 'Ana', establishmentName: 'Salão', status: 'INTENTION', services: [], exitPenaltyValue: '5.00' },
      { id: 'p3', desiredTime: daqui(50), professionalName: 'Bia', establishmentName: 'Salão', status: 'INTENTION', services: [], exitPenaltyValue: '0.00', toleranceUntil: daqui(8) },
    ];
    const { getByTestId } = renderWithProviders(<Attendances />);
    expect(getByTestId('tolerancia-agendamento-p3')).toBeTruthy();
    fireEvent.press(getByTestId('filtro-agendamentos-MES'));
    fireEvent.press(getByTestId('cancelar-agendamento-p1'));
    await waitFor(() => expect(alertSpy.mock.calls.at(-1)?.[0]).toBe('Cancelar agendamento'));
    expect(alertSpy.mock.calls.at(-1)?.[1]).toContain('gera multa de R$ 5,00');
    await tocarNoAlerta('Cancelar agendamento');
    expect(mockCancelIntention).toHaveBeenLastCalledWith('p1', 'tk', 5);
    expect(mockMedir).toHaveBeenLastCalledWith('desistiu', { de: 'agendamento', multa: 'sim' });
  });

  it('409 com outro valor: o aviso volta com a multa do servidor e repete com ela', async () => {
    mockIntentions = [
      { id: 'p2', desiredTime: daqui(DOIS_DIAS), professionalName: 'Ana', establishmentName: 'Salão', status: 'INTENTION', services: [] },
    ];
    mockCancelIntention.mockRejectedValueOnce({ response: { status: 409, data: { code: 'EXIT_PENALTY_NOT_ACKNOWLEDGED', exitPenaltyValue: 3 } } });
    const { getByTestId } = renderWithProviders(<Attendances />);
    fireEvent.press(getByTestId('cancelar-agendamento-p2'));
    await tocarNoAlerta('Cancelar agendamento');
    expect(mockCancelIntention).toHaveBeenLastCalledWith('p2', 'tk', undefined);
    expect(alertSpy.mock.calls.at(-1)?.[1]).toContain('gera multa de R$ 3,00');
    await tocarNoAlerta('Cancelar agendamento');
    expect(mockCancelIntention).toHaveBeenLastCalledWith('p2', 'tk', 3);
  });
});

describe('Atendimentos — realizados', () => {
  beforeEach(() => {
    contagem({ activeQueue: null, isInQueue: false });
    historico([REALIZADO]);
  });

  it('o toque abre o detalhe, e dali o profissional', () => {
    const { getAllByText, getByText, queryByText } = renderWithProviders(<Attendances />);
    fireEvent.press(getAllByText('Carlos')[getAllByText('Carlos').length - 1]);
    fireEvent.press(getByText('detalhe-ver-profissional'));
    expect(mockNavigate).toHaveBeenCalledWith('professionalInfo', expect.objectContaining({ professionalId: 'p1' }));
    expect(queryByText('detalhe-ver-profissional')).toBeNull();
  });

  it('do detalhe, avaliar abre a avaliação; fechar fecha', async () => {
    const { getAllByText, getByText, queryByText } = renderWithProviders(<Attendances />);
    fireEvent.press(getAllByText('Carlos')[getAllByText('Carlos').length - 1]);
    fireEvent.press(getByText('detalhe-avaliar'));
    expect(getByText('avaliar-Carlos')).toBeTruthy();
    fireEvent.press(getByText('avaliar-Carlos'));
    await waitFor(() => expect(queryByText('avaliar-Carlos') === null).toBe(true));
  });

  it('o convite "Avaliar agora" abre a avaliação direto', () => {
    const { getByTestId, getByText } = renderWithProviders(<Attendances />);
    fireEvent.press(getByTestId('avaliar-agora'));
    expect(getByText('avaliar-Carlos')).toBeTruthy();
  });

  // fechar-cards-avaliacao-e-repetir (André, 22/10): o convite de avaliar ganha o X.
  it('o convite de avaliar fecha no X', () => {
    const { getByTestId, queryByTestId } = renderWithProviders(<Attendances />);
    expect(getByTestId('convite-avaliar')).toBeTruthy();
    fireEvent.press(getByTestId('convite-avaliar-fechar'));
    expect(queryByTestId('convite-avaliar')).toBeNull();
  });

  it('fechar o detalhe', () => {
    const { getByTestId, getByText, queryByText } = renderWithProviders(<Attendances />);
    fireEvent.press(getByTestId('convite-avaliar'));
    fireEvent.press(getByText('detalhe-fechar'));
    expect(queryByText('detalhe-fechar')).toBeNull();
  });
});

describe('Atendimentos — o que sobra (cobertura-98)', () => {
  it('histórico com mais páginas: "Carregar mais" pede a próxima; sem próxima, o botão não existe', () => {
    contagem({ activeQueue: null, isInQueue: false });
    const fetchNextPage = jest.fn();
    mockHistory.mockReturnValue({
      data: [REALIZADO],
      isLoading: false,
      refetch: mockRefetch,
      isRefetching: false,
      hasNextPage: true,
      fetchNextPage,
      isFetchingNextPage: false,
    });
    const tela = renderWithProviders(<Attendances />);
    fireEvent.press(tela.getByTestId('historico-carregar-mais'));
    expect(fetchNextPage).toHaveBeenCalledTimes(1);

    tela.unmount();
    historico([REALIZADO]);
    expect(renderWithProviders(<Attendances />).queryByTestId('historico-carregar-mais')).toBeNull();
  });

  it('sem histórico nem agenda carregados, a tela abre vazia', () => {
    contagem({ activeQueue: null, isInQueue: false });
    mockHistory.mockReturnValue({ data: undefined, isLoading: false, refetch: mockRefetch, isRefetching: false });
    mockIntentions = undefined;
    const { getByText, queryByTestId } = renderWithProviders(<Attendances />);
    expect(getByText('Nenhum atendimento em andamento')).toBeTruthy();
    expect(getByText('Nenhum atendimento realizado ainda')).toBeTruthy();
    expect(queryByTestId('meus-agendamentos')).toBeNull();
    expect(mockJoin).not.toHaveBeenCalled();
  });

  it('atendimento ativo no histórico sem fila no aparelho: a fila volta com a loja e o profissional', () => {
    contagem({ activeQueue: null, isInQueue: false });
    historico([{ ...REALIZADO, id: 'v1', status: 'SCHEDULED', scheduledTime: new Date().toISOString() }]);
    renderWithProviders(<Attendances />);
    expect(mockJoin).toHaveBeenCalledWith(expect.objectContaining({
      attendanceId: 'v1', professionalId: 'p1', professionalName: 'Carlos', establishmentId: 'e1', establishmentName: 'Barbearia', status: 'SCHEDULED',
    }));
  });

  it('com fila viva no aparelho, ou só atendimento encerrado no histórico, a fila não é refeita', () => {
    historico([{ ...REALIZADO, id: 'v1', status: 'SCHEDULED', scheduledTime: new Date().toISOString() }]);
    renderWithProviders(<Attendances />).unmount();
    contagem({ activeQueue: null, isInQueue: false });
    historico([REALIZADO]);
    renderWithProviders(<Attendances />);
    expect(mockJoin).not.toHaveBeenCalled();
  });

  it('atendimento ativo no histórico e, no aparelho, só a fila antiga encerrada: a fila nova entra', () => {
    contagem({ activeQueue: { attendanceId: 'velho', status: 'FINISHED' }, isInQueue: false });
    historico([{ ...REALIZADO, id: 'v1', status: 'SCHEDULED', scheduledTime: new Date().toISOString() }]);
    renderWithProviders(<Attendances />);
    expect(mockJoin).toHaveBeenCalledWith(expect.objectContaining({ attendanceId: 'v1' }));
  });

  it('o convite sem o nome do profissional abre a avaliação mesmo assim', () => {
    contagem({ activeQueue: null, isInQueue: false });
    historico([{ ...REALIZADO, professionalName: undefined }]);
    const { getByTestId, getByText } = renderWithProviders(<Attendances />);
    fireEvent.press(getByTestId('avaliar-agora'));
    expect(getByText('avaliar-')).toBeTruthy();
  });

  it('cancelado, sem loja e sem valor: "—" e só "ver detalhes"', () => {
    contagem({ activeQueue: null, isInQueue: false });
    historico([
      { ...REALIZADO, id: 'c1', status: 'CANCELLED', establishmentName: undefined, totalValue: null, services: [{ customName: 'Barba' }] },
    ]);
    const { getByText, queryByTestId } = renderWithProviders(<Attendances />);
    expect(getByText('Barba')).toBeTruthy();
    expect(getByText('—')).toBeTruthy();
    expect(getByText('Toque para ver detalhes')).toBeTruthy();
    expect(queryByTestId('historico-loja-c1')).toBeNull();
  });

  it('"Cancelando..." enquanto o pedido de troca e o agendamento cancelam', async () => {
    mockPending = [{ offerId: 'o1', professionalName: 'Ana', establishmentName: 'Studio' }];
    mockIntentions = [
      { id: 'i1', desiredTime: daqui(DOIS_DIAS), professionalName: 'Bia', establishmentName: 'Salão', status: 'INTENTION', services: [] },
    ];
    mockCancelSwap.mockReturnValue(new Promise(() => {}));
    mockCancelIntention.mockReturnValue(new Promise(() => {}));
    const { getAllByText } = renderWithProviders(<Attendances />);
    fireEvent.press(getAllByText('Cancelar')[0]);
    act(() => {
      void tocarNoAlerta('Cancelar pedido');
    });
    fireEvent.press(getAllByText('Cancelar')[0]);
    act(() => {
      void tocarNoAlerta('Cancelar agendamento');
    });
    await waitFor(() => expect(getAllByText('Cancelando...')).toHaveLength(2));
  });
});

describe('Atendimentos — notificacao-avaliar (CLI-33)', () => {
  beforeEach(() => contagem({ activeQueue: null, isInQueue: false }));

  it('sem avaliar: o card tem o ponto; cancelado, não', () => {
    historico([REALIZADO, { ...REALIZADO, id: 'c1', status: 'CANCELLED' }]);
    const { getByTestId, queryByTestId } = renderWithProviders(<Attendances />);
    expect(getByTestId('sem-avaliar-r1')).toBeTruthy();
    expect(queryByTestId('sem-avaliar-c1')).toBeNull();
  });

  // dot-do-card-sem-avaliacao (André, 23/10): o ponto fica na bordinha do card, e não ao lado do nome.
  it('o ponto do corte sem avaliar é o do card: absoluto no canto superior direito, 10 de tamanho, e não está na linha do nome', () => {
    historico([REALIZADO]);
    const { getByTestId, getByText } = renderWithProviders(<Attendances />);
    const ponto = getByTestId('sem-avaliar-r1');
    const estilo = StyleSheet.flatten(ponto.props.style);
    // dot-no-canto-do-card (André, 24/10): canto superior direito, meio dentro e meio fora da borda
    expect(estilo).toMatchObject({ position: 'absolute', right: -5, top: -5, width: 10, height: 10 });
    // O irmao do nome nao e mais o ponto: o pai do nome nao o contem.
    const nome = getByText(REALIZADO.professionalName as string);
    expect(nome.parent?.findAll((n: { props?: { testID?: string } }) => n.props?.testID === 'sem-avaliar-r1').length ?? 0).toBe(0);
  });

  it('pelo push de concluído: abre a avaliação do atendimento e limpa o parâmetro', () => {
    historico([REALIZADO]);
    mockRouteParams = { avaliar: 'r1' };
    const { getByText } = renderWithProviders(<Attendances />);
    expect(getByText('avaliar-Carlos')).toBeTruthy();
    expect(mockSetParams).toHaveBeenCalledWith({ avaliar: undefined });
  });

  it('pelo push de um atendimento que não dá para avaliar: só limpa', () => {
    historico([{ ...REALIZADO, status: 'CANCELLED' }]);
    mockRouteParams = { avaliar: 'r1' };
    const { queryByText } = renderWithProviders(<Attendances />);
    expect(queryByText('avaliar-Carlos')).toBeNull();
    expect(mockSetParams).toHaveBeenCalledWith({ avaliar: undefined });
  });

  it('pelo push, com o histórico ainda vazio: espera', () => {
    historico([]);
    mockRouteParams = { avaliar: 'r1' };
    const { queryByText } = renderWithProviders(<Attendances />);
    expect(mockSetParams).not.toHaveBeenCalled();
    expect(queryByText('avaliar-Carlos')).toBeNull();
  });
});

describe('Atendimentos — pendencia-de-pagamento (CLI-30)', () => {
  beforeEach(() => contagem({ activeQueue: null, isInQueue: false }));

  it('o que falta pagar aparece no topo, com o ponto, e o toque abre o Pix', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { usePendenciaStore } = require('@stores/pendenciaStore');
    mockPendentes = [
      { attendance_id: 'a1', status: 'PENDING', amount: 45, professional_name: 'Carlos', establishment_name: 'Barbearia' },
      { attendance_id: 'a2', status: 'AWAITING_CONFIRMATION', amount: '10' },
    ];
    const { getByTestId, getByText } = renderWithProviders(<Attendances />);
    expect(getByTestId('pendente-a1')).toBeTruthy();
    expect(getByText('Pagamento pendente · R$ 45,00')).toBeTruthy();
    expect(getByText('Carlos · Barbearia')).toBeTruthy();
    expect(getByText('Aguardando o profissional confirmar · R$ 10,00')).toBeTruthy();
    expect(getByText('Toque para pagar')).toBeTruthy();
    fireEvent.press(getByTestId('pagar-a1'));
    expect(usePendenciaStore.getState().pagando).toBe('a1');
    expect(mockRefetchPendentes).toHaveBeenCalled();
  });

  it('sem pendência, sem a seção', () => {
    mockPendentes = [];
    const { queryByTestId } = renderWithProviders(<Attendances />);
    expect(queryByTestId('pagamentos-pendentes')).toBeNull();
  });
});

