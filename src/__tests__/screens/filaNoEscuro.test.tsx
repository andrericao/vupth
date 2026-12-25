import { TEMAS, estilo, fundoDe, fundosDa, icones, montar } from '../utils/lerTema';
import { QueueStatus } from '@screens/QueueStatus';
import { coresDoTema } from '@domain/tema';
import { contraste } from '@domain/contrast';

// A tela da fila no escuro. Antes: "PRONTO!" e o fundo da pagina eram forest e #FFFFFF fixos, os textos do cartao
// "Marcar de novo" e o ring do tempo eram #163300, e o "Info" do topo e o carrossel tambem. Cada estado e renderizado
// nos dois temas e o teste le a cor RESOLVIDA.

const mockNavigate = jest.fn();
const mockLeave = jest.fn();
let mockEstado: Record<string, unknown> = {};

// A chave do codigo de inicio (DEC-375) vem do /features/me por react-query: aqui, desligada.
jest.mock('@hooks/useFusoDaLoja', () => ({ useFusoDaLoja: () => undefined }));
jest.mock('@hooks/useRecursos', () => ({ useRecurso: () => false }));
jest.mock('expo-secure-store');
jest.mock('lucide-react-native', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  return new Proxy({}, { get: (_alvo, nome) => (props: object) => React.createElement('Icone', { ...props, nome: String(nome) }) });
});
jest.mock('@theme/liberacao', () => ({ ESCURO_LIBERADO: true }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
  useRoute: () => ({ params: { professionalId: 'p1', establishmentId: 'e1' } }),
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
let mockPodeOferecer = false;
let mockTelaDoPush = true;
jest.mock('@hooks/ofertaDePush', () => ({
  podeOferecerPush: () => Promise.resolve(mockPodeOferecer),
  get TELA_DO_PUSH_VISIVEL() {
    return mockTelaDoPush;
  },
}));
jest.mock('@hooks/useMostraPosicao', () => ({ useMostraPosicao: () => true }));
jest.mock('@hooks/useQueueCountdown', () => ({ useQueueCountdown: () => mockEstado }));
const mockPagamento = jest.fn();
jest.mock('@services/paymentService', () => ({ paymentService: { get: (...a: unknown[]) => mockPagamento(...a) } }));
jest.mock('@hooks/useSwapOffers', () => ({
  useSwapOffers: () => ({ data: [] }),
  useMeusPedidosDeTroca: () => ({ data: [], refetch: jest.fn() }),
}));
jest.mock('@stores/authStore', () => ({
  useAuthStore: (sel: (s: unknown) => unknown) => sel({ accessToken: 'tk', user: { id: 'u1' } }),
}));
jest.mock('@stores/ratedStore', () => ({ useRatedStore: (sel: (s: unknown) => unknown) => sel({ ids: [] }) }));
jest.mock('@stores/queueStore', () => {
  const estado = { leaveQueue: () => mockLeave(), updateQueue: jest.fn() };
  const useQueueStore = (sel: (s: unknown) => unknown) => sel(estado);
  useQueueStore.getState = () => ({ ...estado, joinQueue: jest.fn(), activeQueue: null });
  return { useQueueStore };
});
jest.mock('@components/SwapOffersModal', () => {
  const { Text } = jest.requireActual('react-native');
  return { SwapOffersModal: ({ visible }: { visible: boolean }) => (visible ? <Text>trocas-abertas</Text> : null) };
});
jest.mock('@components/ChangeTurnModal', () => ({ ChangeTurnModal: () => null }));
jest.mock('@components/RescheduleModal', () => ({ RescheduleModal: () => null }));
jest.mock('@components/RatingModal', () => {
  const { Text } = jest.requireActual('react-native');
  return { RatingModal: ({ visible, onClose }: { visible: boolean; onClose: () => void }) => (visible ? <Text onPress={onClose}>avaliacao-aberta</Text> : null) };
});
jest.mock('@components/QueueDisclaimerModal', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    QueueDisclaimerModal: ({ visible, onClose }: { visible: boolean; onClose: (n: boolean) => void }) =>
      visible ? <Text onPress={() => onClose(true)}>aviso-da-estimativa</Text> : null,
  };
});

jest.setTimeout(90000);

const FILA = {
  attendanceId: 'a1',
  professionalId: 'p1',
  professionalName: 'Carlos',
  establishmentId: 'e1',
  establishmentName: 'Barbearia',
  enteredAt: 0,
  estimatedMinutes: 20,
  status: 'FINISHED',
  serviceMinutes: 30,
};

function estado(over: Record<string, unknown>) {
  mockEstado = {
    remaining: 20, elapsedSeconds: 0, color: '#F59E0B',
    isInQueue: false, isBeingAttended: false, isPaused: false, isFinished: false,
    refresh: jest.fn(), activeQueue: FILA,
    ...over,
  };
}

describe.each(TEMAS)('fila no tema %s', (tema) => {
  const c = coresDoTema(tema);
  const legivel = (cor: string | undefined, fundo: string, minimo = 4.5) => expect(contraste(cor as string, fundo)).toBeGreaterThanOrEqual(minimo);

  beforeEach(() => {
    jest.clearAllMocks();
    mockPodeOferecer = false;
    mockTelaDoPush = true;
    mockPagamento.mockResolvedValue({ data: { status: 'PAID', amount: 30 } });
  });

  it('concluido: a pagina e o background do tema (nao branco fixo), "PRONTO!" le textPrimary e o selo le onGreen sobre o green', () => {
    estado({ isFinished: true });
    const tela = montar(tema, <QueueStatus />);
    const fundos = fundosDa(tela.toJSON());
    expect(fundos).toContain(c.background);
    if (tema === 'escuro') expect(fundos).not.toContain('#FFFFFF');
    const titulo = tela.getByText('PRONTO!');
    expect(estilo(titulo).color).toBe(c.textPrimary);
    legivel(c.textPrimary, c.background);
    expect(icones(tela, 'Check')[0].props.color).toBe(c.onGreen);
    legivel(c.onGreen, c.green, 3);
  });

  it('concluido: o cartao "Marcar de novo" le onGreenTint sobre o greenTint, texto e chevron', () => {
    estado({ isFinished: true });
    const tela = montar(tema, <QueueStatus />);
    const titulo = tela.getByText('Marcar de novo com Carlos');
    expect(estilo(titulo).color).toBe(c.onGreenTint);
    expect(fundoDe(titulo)).toBe(c.greenTint);
    legivel(c.onGreenTint, c.greenTint);
    expect(icones(tela, 'ChevronRight')[0].props.color).toBe(c.onGreenTint);
  });

  it('em atendimento (fora da fila): o tempo le textPrimary sobre a surface, nao o forest que some no escuro', () => {
    estado({ isBeingAttended: true, activeQueue: { ...FILA, status: 'IN_PROGRESS' } });
    const tela = montar(tema, <QueueStatus />);
    const tempo = tela.getByTestId('queue-time');
    expect(estilo(tempo).color).toBe(c.textPrimary);
    legivel(c.textPrimary, c.surface);
  });

  it('aguardando: o heroi e verde nos dois temas, e o nome, a loja e o Info leem onGreen', () => {
    estado({ isInQueue: true, activeQueue: { ...FILA, status: 'SCHEDULED' } });
    const tela = montar(tema, <QueueStatus />);
    expect(estilo(tela.getByTestId('queue-professional')).color).toBe(c.onGreen);
    const loja = tela.getByText(/Barbearia/);
    expect(estilo(loja).color).toBe(`${c.onGreen}CC`);
    expect(icones(tela, 'Info')[0].props.color).toBe(c.onGreen);
    legivel(c.onGreen, c.green);
  });
});
