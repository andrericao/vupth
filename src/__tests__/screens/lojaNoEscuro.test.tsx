/**
 * O horario da loja, sem o fuso, e o de Sao Paulo (DEC-519): estes casos sao com o celular la. O CI roda em UTC.
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Sao_Paulo"}
 */
import { fireEvent, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { TEMAS, estilo, fundoDe, icones, montar } from '../utils/lerTema';
import { EstablishmentDetail } from '@screens/EstablishmentDetail';
import { ProfessionalInfo } from '@screens/ProfessionalInfo';
import { ServiceSelection } from '@screens/ServiceSelection';
import { establishmentService } from '@services/establishmentService';
import { coresDoTema } from '@domain/tema';
import { contraste } from '@domain/contrast';

// A loja no escuro. Antes: titulo da lista de profissionais, nome do profissional, nome e PRECO do servico, icones do
// topo e do endereco eram `$forest`/#163300 (o mesmo nos dois temas) ou #454745 (o cinza do claro) sobre o grafite:
// 1,10 a 2,06:1, e na escolha do servico nao dava para ler o que se escolhia. Cada tela e renderizada nos dois temas e o
// teste le a cor RESOLVIDA e mede o contraste.

let mockRouteParams: Record<string, unknown> = {};
let mockLoja: Record<string, unknown> | null = null;
let mockProfs: unknown[] = [];
let mockHoras: unknown;

jest.mock('expo-secure-store');
jest.mock('lucide-react-native', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  return new Proxy({}, { get: (_alvo, nome) => (props: object) => React.createElement('Icone', { ...props, nome: String(nome) }) });
});
jest.mock('@theme/liberacao', () => ({ ESCURO_LIBERADO: true }));
jest.mock('@components/AvisarQuandoAbrir', () => ({ AvisarQuandoAbrir: () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
  useRoute: () => ({ params: mockRouteParams }),
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('@hooks/useQueueSocket', () => ({ useQueueSocket: jest.fn() }));
jest.mock('@hooks/useTabBarInset', () => ({ useTabBarInset: () => 0 }));
jest.mock('@stores/favoritesStore', () => ({
  useFavoritesStore: (sel: (s: unknown) => unknown) => sel({ ids: ['e1'], toggleFavorite: jest.fn() }),
}));
jest.mock('@stores/authStore', () => ({
  useAuthStore: (sel: (s: unknown) => unknown) => sel({ accessToken: 't', isAuthenticated: true, user: null }),
}));
jest.mock('@hooks/useEstablishments', () => ({
  useEstablishment: () => ({ data: mockLoja, isLoading: false, isError: false }),
  useProfessionalsWithQueue: () => ({ data: mockProfs }),
  useEstablishmentHours: () => ({ data: mockHoras }),
  useSnapshotDaLoja: () => undefined,
}));
jest.mock('@hooks/useMeusCupons', () => ({ useMeusCupons: () => [] }));
jest.mock('@hooks/usePagamentoAdiantado', () => ({ ...jest.requireActual('@hooks/usePagamentoAdiantado'), usePagamentoAdiantado: () => false }));
jest.mock('@hooks/useRecursos', () => ({ useRecurso: () => false }));
jest.mock('@hooks/useFusoDaLoja', () => ({ useFusoDaLoja: () => undefined }));
jest.mock('@hooks/useVagas', () => ({
  useMudarMonitoramentoDeVaga: () => ({ pedir: { mutateAsync: jest.fn() }, pedirGrupo: { mutateAsync: jest.fn() } }),
}));
jest.mock('@services/establishmentService', () => ({
  establishmentService: {
    getById: jest.fn(),
    getProfessionalsWithQueue: jest.fn(),
    getServiceItemsByProfessional: jest.fn(),
    getHours: jest.fn(() => Promise.resolve({ data: null })),
  },
}));
jest.mock('@services/intentionsService', () => ({
  intentionsService: { getPublicAgenda: jest.fn(() => Promise.resolve({ data: null })), create: jest.fn() },
}));
jest.mock('@services/penaltyService', () => ({
  penaltyService: { listPending: jest.fn(() => Promise.resolve({ data: { total: 0, penalties: [] } })) },
}));
jest.mock('@services/paymentService', () => ({
  paymentService: { pendentes: jest.fn(() => Promise.resolve({ data: { count: 0, total: 0, items: [] } })) },
}));
jest.mock('@services/swapOfferService', () => ({ swapOfferService: { create: jest.fn() } }));
jest.mock('@services/cutRequestService', () => ({ cutRequestService: { create: jest.fn() } }));
jest.mock('@utils/copiar', () => ({ copiarTexto: jest.fn() }));

jest.setTimeout(90000); // o primeiro mount do Gluestack e caro sob o jest

const mockGetById = establishmentService.getById as jest.Mock;
const mockGetProfs = establishmentService.getProfessionalsWithQueue as jest.Mock;
const mockGetServices = establishmentService.getServiceItemsByProfessional as jest.Mock;

const LOJA = {
  id: 'e1',
  name: 'Barbearia',
  open_status: 'OPEN',
  is_open: true,
  services: [],
  ownerId: 'o1',
  urlImage: null,
  status: 'ACTIVE',
  rating_average: 4.5,
  rating_count: 12,
  distance_km: 1.25,
  address: { street: 'Rua A', number: '10', neighborhood: 'Centro', city: 'Campinas', latitude: -22, longitude: -47 },
};
const profissional = (extra: Record<string, unknown> = {}) => ({
  id: 'p1',
  name: 'Carlos Lima',
  specialty: 'barber',
  is_available: true,
  work_status: 'WORKING',
  current_attendance: null,
  waiting_list: [],
  queue_count: 0,
  estimated_wait_minutes: 0,
  rating_average: 4.8,
  rating_count: 12,
  ...extra,
});
const HOJE = new Date();
const DIAS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const iso = (d: Date) => `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;
const HORARIOS = {
  configured: true,
  weekly: DIAS.map((day) => ({ day, closed: false, opens: '08:00', closes: '18:00' })),
  exceptions: [],
  upcoming: [{ date: iso(HOJE), day: DIAS[HOJE.getDay()], closed: false, opens: '08:00', closes: '18:00' }],
};
const SERVICOS = [
  { id: 's1', customName: 'Corte na máquina', price: 40, estimatedMinutes: 25, weeklyAverageDurationInMinutes: 25 },
  { id: 's2', customName: 'Barba completa', price: 30, estimatedMinutes: 20, weeklyAverageDurationInMinutes: 20 },
];

describe.each(TEMAS)('loja no tema %s', (tema) => {
  const c = coresDoTema(tema);
  const legivel = (cor: string | undefined, fundo: string, minimo = 4.5) => expect(contraste(cor as string, fundo)).toBeGreaterThanOrEqual(minimo);

  beforeEach(() => {
    jest.clearAllMocks();
    mockLoja = { ...LOJA };
    mockProfs = [profissional()];
    mockHoras = HORARIOS;
    mockRouteParams = { establishmentId: 'e1' };
  });

  it('Detalhe da loja: o titulo da lista, o nome do profissional e os icones leem o tema (nada de forest sobre o grafite)', () => {
    const tela = montar(tema, <EstablishmentDetail />);
    const lista = tela.getByText('Quem está atendendo');
    expect(estilo(lista).color).toBe(c.textPrimary);
    legivel(estilo(lista).color, c.background);
    const nome = tela.getByText('Carlos Lima');
    expect(estilo(nome).color).toBe(c.textPrimary);
    legivel(estilo(nome).color, fundoDe(nome));
    // icones do topo (sobre o greenTint do botao redondo) e da linha do profissional (sobre a surface)
    expect(icones(tela, 'Heart')[0].props.color).toBe(c.onGreenTint);
    expect(icones(tela, 'Share2')[0].props.color).toBe(c.onGreenTint);
    legivel(c.onGreenTint, c.greenTint, 3);
    expect(icones(tela, 'Info')[0].props.color).toBe(c.textPrimary);
    expect(icones(tela, 'ChevronRight')[0].props.color).toBe(c.textSecondary);
    legivel(c.textSecondary, c.surface, 3);
    // endereco e horario: o cinza do claro (#454745) deixou de ser fixo
    for (const nomeIcone of ['MapPin', 'Clock']) expect(icones(tela, nomeIcone)[0].props.color).toBe(c.textSecondary);
  });

  it('Detalhe da loja: o selo "Ao vivo" e o par onGreenTint sobre o greenTint', () => {
    mockLoja = { ...LOJA };
    mockProfs = [profissional({ current_attendance: { id: 'a1', clientName: 'Ana', status: 'IN_PROGRESS' }, queue_count: 1 })];
    const tela = montar(tema, <EstablishmentDetail />);
    const selo = tela.getByText('Ao vivo');
    expect(estilo(selo).color).toBe(c.onGreenTint);
    expect(fundoDe(selo)).toBe(c.greenTint);
    legivel(c.onGreenTint, c.greenTint);
  });

  it('Detalhe da loja fechada: o aviso e o par onAccentPeach sobre o warning', () => {
    mockLoja = { ...LOJA, open_status: 'CLOSED', is_open: false };
    const tela = montar(tema, <EstablishmentDetail />);
    const aviso = tela.getAllByText(/Fechada agora/).find((n) => estilo(n).color === c.onAccentPeach);
    expect(aviso).toBeTruthy();
    legivel(c.onAccentPeach, c.warning);
  });

  it('Profissional: nome, "Servicos", servicos e preco leem textPrimary, e o contato e o icone tambem', async () => {
    mockRouteParams = { professionalId: 'p1', establishmentId: 'e1', professionalName: 'Carlos' };
    mockGetById.mockResolvedValue({ data: { id: 'e1', name: 'Barbearia do Zé' } });
    mockProfs = [profissional({ contact_phone: '+55 (11) 98888-7777' })];
    mockGetProfs.mockResolvedValue({ data: { professionals: mockProfs } });
    mockGetServices.mockResolvedValue({ data: SERVICOS });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
    const tela = montar(tema, <QueryClientProvider client={client}><ProfessionalInfo /></QueryClientProvider>);
    const servico = await tela.findByText('Corte na máquina');
    expect(estilo(servico).color).toBe(c.textPrimary);
    legivel(estilo(servico).color, fundoDe(servico));
    const titulo = tela.getByText('Serviços');
    expect(estilo(titulo).color).toBe(c.textPrimary);
    legivel(estilo(titulo).color, c.background);
    expect(estilo(tela.getByText('R$ 40,00')).color).toBe(c.textPrimary);
    await waitFor(() => expect(icones(tela, 'Phone').length).toBeGreaterThan(0));
    expect(icones(tela, 'Phone')[0].props.color).toBe(c.textPrimary);
    expect(icones(tela, 'Share2')[0].props.color).toBe(c.onGreenTint);
  });

  it('Escolha do servico: nome e preco leem textPrimary e a caixa marcada e o par selecionado/onSelecionadoBranco', async () => {
    mockRouteParams = {
      professionalId: 'p1',
      professionalName: 'Carlos',
      establishmentId: 'e1',
      establishmentName: 'Barbearia',
      estimatedWaitMinutes: 20,
    };
    mockGetServices.mockResolvedValue({ data: SERVICOS });
    const tela = montar(tema, <ServiceSelection />);
    const nome = await tela.findByText('Corte na máquina');
    expect(estilo(nome).color).toBe(c.textPrimary);
    legivel(estilo(nome).color, fundoDe(nome));
    const preco = tela.getByText('R$ 40,00');
    expect(estilo(preco).color).toBe(c.textPrimary);
    legivel(estilo(preco).color, fundoDe(preco));
    // marcado: a linha ganha o greenTint, o texto segue legivel e a caixa tem o par selecionado
    fireEvent.press(tela.getByTestId('service-s1'));
    await waitFor(() => expect(icones(tela, 'Check').length).toBeGreaterThan(0));
    expect(icones(tela, 'Check')[0].props.color).toBe(c.onSelecionadoBranco);
    legivel(c.onSelecionadoBranco, c.selecionado);
    const marcado = tela.getByText('Corte na máquina');
    expect(fundoDe(marcado)).toBe(c.greenTint);
    legivel(estilo(marcado).color, c.greenTint);
  });
});
