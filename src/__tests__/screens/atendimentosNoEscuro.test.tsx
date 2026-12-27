import { TEMAS, estilo, fundoDe, icones, montar } from '../utils/lerTema';
import { Attendances } from '@screens/Attendances';
import { useClientAttendances } from '@hooks/useAttendances';
import { useQueueCountdown } from '@hooks/useQueueCountdown';
import { coresDoTema } from '@domain/tema';
import { contraste } from '@domain/contrast';

// Atendimentos no escuro. Antes: o titulo do convite de avaliar (1,10:1), o icone da pessoa, os chevrons e o icone do
// historico eram #163300/#454745 sobre o grafite, e os selos CONCLUIDO/CANCELADO/RETIRADO eram pares fixos do claro,
// que viravam manchas brilhantes. Cada tela e renderizada nos dois temas e o teste le a cor RESOLVIDA.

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
let mockPending: unknown[] = [];
let mockRouteParams: Record<string, unknown> | undefined;
const mockSetParams = jest.fn();

jest.mock('expo-secure-store');
// pedir-encaixe (CLI-25): o card do encaixe tem o proprio teste (CartoesDeEncaixe.test).
jest.mock('@components/CartoesDeEncaixe', () => ({ CartoesDeEncaixe: () => null }));
jest.mock('lucide-react-native', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  return new Proxy({}, { get: (_alvo, nome) => (props: object) => React.createElement('Icone', { ...props, nome: String(nome) }) });
});
jest.mock('@theme/liberacao', () => ({ ESCURO_LIBERADO: true }));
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
// cliente-em-duas-lojas (DEC-599): sem horários que cruzam; o hook tem o próprio teste.
jest.mock('@hooks/useCruzamentos', () => ({ useCruzamentos: () => () => null }));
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
// agenda-liberada-e-solicitacao (#220) trouxe o Aguardando a Atendimentos depois deste teste (#200): sem o mock, faltava o QueryClient.
// Valores fixos: um array novo a cada render faz a tela renderizar sem parar.
const mockAguardando: unknown[] = [];
const mockRefetchAguardando = jest.fn();
jest.mock('@hooks/usePedidosAguardando', () => ({
  usePedidosAguardando: () => ({ data: mockAguardando, refetch: mockRefetchAguardando }),
}));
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
const realizado = (id: string, status: string) => ({
  id,
  professionalId: 'p1',
  professionalName: 'Carlos',
  establishmentId: 'e1',
  establishmentName: 'Barbearia',
  status,
  scheduledTime: '2026-09-19T14:00:00Z',
  services: [],
  totalValue: 30,
});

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
function historico(data: unknown[] = []) {
  mockHistory.mockReturnValue({ data, isLoading: false, refetch: mockRefetch, isRefetching: false });
}

describe.each(TEMAS)('Atendimentos no tema %s', (tema) => {
  const c = coresDoTema(tema);
  const legivel = (cor: string | undefined, fundo: string, minimo = 4.5) => expect(contraste(cor as string, fundo)).toBeGreaterThanOrEqual(minimo);

  beforeEach(() => {
    jest.clearAllMocks();
    mockIntentions = [];
    mockPending = [];
    mockRouteParams = undefined;
    mockPendentes = undefined;
    mockMultas = null;
    contagem();
    historico();
  });

  it('os selos do historico (os que chegam a lista: concluido, cancelado, retirado) leem os pares do tema e passam de 4,5:1', () => {
    historico([realizado('r1', 'FINISHED'), realizado('r2', 'CANCELLED'), realizado('r3', 'REMOVED')]);
    const tela = montar(tema, <Attendances />);
    const pares: [string, string, string][] = [
      ['Concluído', c.onGreenTint, c.greenTint],
      ['Cancelado', c.danger, c.surface],
      ['Retirado pela loja', c.danger, c.surface],
    ];
    for (const [texto, cor, fundo] of pares) {
      const no = tela.getByText(texto);
      expect([texto, estilo(no).color]).toEqual([texto, cor]);
      expect([texto, fundoDe(no)]).toEqual([texto, fundo]);
      legivel(cor, fundo);
    }
  });

  it('o convite de avaliar: titulo e estrela leem onGreenTint sobre o greenTint, e "Avaliar" le onGreen sobre o green', () => {
    historico([realizado('r1', 'FINISHED')]);
    const tela = montar(tema, <Attendances />);
    const titulo = tela.getByText('Como foi com Carlos?');
    expect(estilo(titulo).color).toBe(c.onGreenTint);
    expect(fundoDe(titulo)).toBe(c.greenTint);
    legivel(c.onGreenTint, c.greenTint);
    expect(icones(tela, 'Star')[0].props.color).toBe(c.onGreenTint);
    const avaliar = tela.getByText('Avaliar');
    expect(estilo(avaliar).color).toBe(c.onGreen);
    expect(fundoDe(avaliar)).toBe(c.green);
    legivel(c.onGreen, c.green);
  });

  it('o card da fila viva: nome e icone leem o tema sobre o background, o chevron e o texto secundario', () => {
    const tela = montar(tema, <Attendances />);
    const nome = tela.getByText('Barbearia');
    expect(estilo(nome).color).toBe(c.textPrimary);
    legivel(c.textPrimary, c.background);
    expect(icones(tela, 'Users')[0].props.color).toBe(c.textPrimary);
    expect(icones(tela, 'ChevronRight')[0].props.color).toBe(c.textSecondary);
    legivel(c.textSecondary, c.background, 3);
  });

  it('em atendimento: o texto do selo le onGreen sobre o green', () => {
    contagem({ isInQueue: false, isBeingAttended: true });
    const tela = montar(tema, <Attendances />);
    const selo = tela.getByText('Em atendimento');
    expect(estilo(selo).color).toBe(c.onGreen);
    expect(fundoDe(selo)).toBe(c.green);
    legivel(c.onGreen, c.green);
  });

  it('o historico: o chevron le o tema (textPrimary quando da para avaliar) e o icone vazio e o cinza neutro, legivel no escuro', () => {
    const vazio = montar(tema, <Attendances />);
    // tema-fixo: o cinza neutro do estado vazio e o mesmo nos dois temas (no claro e o de sempre).
    expect(icones(vazio, 'Clock')[0].props.color).toBe('#9CA3AF');
    if (tema === 'escuro') legivel('#9CA3AF', c.background, 3);
    vazio.unmount();
    historico([realizado('r1', 'FINISHED')]);
    const com = montar(tema, <Attendances />);
    const chevrons = icones(com, 'ChevronRight').map((n) => n.props.color);
    expect(chevrons).toContain(c.textPrimary);
    if (tema === 'escuro') expect(chevrons).not.toContain('#163300');
  });
});
