import { FlatList } from 'react-native';
import { act, fireEvent, within } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { Home } from '@screens/Home';
import { useLocationStore } from '@stores/locationStore';
import { usePedidoDeCorteStore } from '@stores/pedidoDeCorteStore';
import { esquecerGostoDoInicio, guardarGostoDoInicio } from '@stores/gostoDoInicio';
import { formatWaitTime } from '@domain/queue/types';

// faltas-de-teste (CLI-21): os testes da Home so liam o arquivo (busca, "Pra ontem", categorias, voltar ao topo) e
// passavam mesmo com a tela quebrada. Aqui a tela e montada e tocada; so os dados (hooks) sao de mentira.

const mockNavigate = jest.fn();
const mockParentNavigate = jest.fn();
const mockScrollToTop = jest.fn();
const mockMarcar = jest.fn();
const mockVitrine = jest.fn();
const mockTodas = jest.fn();
const mockBusca = jest.fn();
const mockPraOntem = jest.fn();
const mockHistorico = jest.fn();
let mockFila: Record<string, unknown> = {};
let mockAuth: Record<string, unknown> = {};
let mockMostraPosicao = true;

jest.mock('expo-secure-store');
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn(), getParent: () => ({ navigate: mockParentNavigate }) }),
  useRoute: () => ({ params: undefined }),
  useScrollToTop: (ref: unknown) => mockScrollToTop(ref),
  useFocusEffect: jest.fn(),
}));
jest.mock('@hooks/useEstablishments', () => ({
  useVitrinePaginada: (...a: unknown[]) => mockVitrine(...a),
  useEstablishments: (...a: unknown[]) => mockTodas(...a),
  useBuscaDeLojas: (...a: unknown[]) => mockBusca(...a),
  usePraOntem: (...a: unknown[]) => mockPraOntem(...a),
}));
jest.mock('@hooks/useAttendances', () => ({ useClientAttendances: () => ({ data: mockHistorico() }) }));
jest.mock('@hooks/useCampanhasAtivas', () => ({ useCampanhasAtivas: () => [] }));
jest.mock('@hooks/useQueueCountdown', () => ({ useQueueCountdown: () => mockFila }));
jest.mock('@hooks/useMostraPosicao', () => ({ useMostraPosicao: () => mockMostraPosicao }));
jest.mock('@services/addressService', () => ({ addressService: { getMain: jest.fn().mockResolvedValue({ data: null }) } }));
jest.mock('@domain/establishment/posicaoNaLista', () => ({ marcarPosicaoNaLista: (...a: unknown[]) => mockMarcar(...a) }));
jest.mock('@stores/authStore', () => ({ useAuthStore: (sel: (s: unknown) => unknown) => sel(mockAuth) }));
jest.mock('@stores/favoritesStore', () => ({ useFavoritesStore: (sel: (s: unknown) => unknown) => sel({ ids: [] }) }));

const loja = (id: string, name: string, over: Record<string, unknown> = {}) => ({
  id,
  name,
  ownerId: 'o1',
  urlImage: null,
  serviceType: 'BARBER',
  services: ['BARBER'],
  open_status: 'OPEN',
  is_open: true,
  status: 'ACTIVE',
  estimated_wait_minutes: 10,
  ...over,
});

const consulta = (data: unknown[], over: Record<string, unknown> = {}) => ({
  data,
  isLoading: false,
  isError: false,
  isRefetching: false,
  refetch: jest.fn(),
  frescos: true,
  hasNextPage: false,
  isFetchingNextPage: false,
  fetchNextPage: jest.fn(),
  ...over,
});

const LOJAS = [
  loja('barba', 'Barbearia Central', { estimated_wait_minutes: 5 }),
  loja('salao', 'Salão da Bia', { estimated_wait_minutes: 20, serviceType: 'BEAUTY_SALON', services: ['BEAUTY_SALON'] }),
];
const NA_FILA = {
  professionalId: 'p1',
  professionalName: 'Bia',
  establishmentId: 'salao',
  establishmentName: 'Salão da Bia',
  estimatedMinutes: 30,
  position: 3,
};

type Tela = ReturnType<typeof renderWithProviders>;
const lojasNaTela = (tela: Tela) => tela.queryAllByTestId(/^establishment-/).map((n) => n.props.testID.replace('establishment-', ''));
const marcada = (tela: Tela, id: string) => tela.getByTestId(id).props.accessibilityState?.selected;

beforeEach(() => {
  jest.clearAllMocks();
  esquecerGostoDoInicio();
  mockAuth = { isAuthenticated: true, accessToken: 't', user: { first_name: 'Ana', email: 'ana@exemplo.com' } };
  mockFila = { activeQueue: null, remaining: null, isInQueue: false, isLate: false };
  mockMostraPosicao = true;
  mockHistorico.mockReturnValue([]);
  mockVitrine.mockReturnValue(consulta(LOJAS));
  mockTodas.mockReturnValue(consulta(LOJAS));
  mockBusca.mockReturnValue({ data: undefined });
  mockPraOntem.mockReturnValue(consulta([]));
  useLocationStore.setState({ coords: null, location: null, resolved: true });
  usePedidoDeCorteStore.setState({ pedidos: [] });
});

describe('Home na tela: a lista', () => {
  it('saudação, busca e "Recentes" rolam junto com as lojas', () => {
    mockHistorico.mockReturnValue([{ id: 'a1', establishmentId: 'salao', professionalName: 'Bia', endTime: new Date().toISOString() }]);
    const tela = renderWithProviders(<Home />);
    const lista = within(tela.UNSAFE_getByType(FlatList));
    expect(lista.getByText(/^(Bom dia|Boa tarde|Boa noite), Ana$/)).toBeTruthy();
    expect(lista.getByTestId('busca-home')).toBeTruthy();
    expect(lista.getByText('Recentes')).toBeTruthy();
    expect(lista.getByText('Última vez hoje')).toBeTruthy();
    expect(lista.getByText('Perto de você')).toBeTruthy();
    expect(lojasNaTela(tela)).toEqual(['barba', 'salao']);
  });

  it('tocar na loja abre a loja, com a posição dela na lista', () => {
    const tela = renderWithProviders(<Home />);
    fireEvent.press(tela.getByTestId('establishment-salao'));
    expect(mockMarcar).toHaveBeenCalledWith('salao', 1);
    expect(mockNavigate).toHaveBeenCalledWith('establishmentDetail', { establishmentId: 'salao', origem: 'busca' });
  });

  it('carregando, com erro e vazia: cada uma diz o que é', () => {
    mockVitrine.mockReturnValue(consulta([], { isLoading: true }));
    const carregando = renderWithProviders(<Home />);
    expect(carregando.queryByText('Nenhum estabelecimento encontrado')).toBeNull();
    expect(carregando.queryByText('Erro ao carregar estabelecimentos')).toBeNull();
    carregando.unmount();

    mockVitrine.mockReturnValue(consulta(LOJAS, { isError: true }));
    const comErro = renderWithProviders(<Home />);
    expect(comErro.getByText('Erro ao carregar estabelecimentos')).toBeTruthy();
    expect(lojasNaTela(comErro)).toEqual([]);
    comErro.unmount();

    mockVitrine.mockReturnValue(consulta([]));
    expect(renderWithProviders(<Home />).getByText('Nenhum estabelecimento encontrado')).toBeTruthy();
  });

  it('no fim da lista pede a próxima página, uma vez só e só se houver', () => {
    const fim = (over: Record<string, unknown>) => {
      const vitrine = consulta(LOJAS, over);
      mockVitrine.mockReturnValue(vitrine);
      const tela = renderWithProviders(<Home />);
      vitrine.fetchNextPage.mockClear();
      act(() => tela.UNSAFE_getByType(FlatList).props.onEndReached());
      const pediu = vitrine.fetchNextPage.mock.calls.length;
      const carregando = tela.queryByTestId('carregando-mais-lojas') != null;
      tela.unmount();
      return { pediu, carregando };
    };
    expect(fim({ hasNextPage: true })).toEqual({ pediu: 1, carregando: false });
    expect(fim({ hasNextPage: true, isFetchingNextPage: true })).toEqual({ pediu: 0, carregando: true });
    expect(fim({ hasNextPage: false })).toEqual({ pediu: 0, carregando: false });
  });

  it('voltar ao topo: a aba ativa e a pílula rolam esta lista', () => {
    const tela = renderWithProviders(<Home />);
    const lista = mockScrollToTop.mock.calls[0][0].current;
    expect(typeof lista.scrollToOffset).toBe('function');
    const rolar = jest.spyOn(lista, 'scrollToOffset').mockImplementation(() => {});
    // Escondida no topo; aparece depois de rolar bastante.
    expect(tela.queryByTestId('pilula-voltar-ao-topo')).toBeNull();
    const props = tela.UNSAFE_getByType(FlatList).props;
    act(() => {
      props.onLayout({ nativeEvent: { layout: { height: 800 } } });
      props.onScroll({ nativeEvent: { contentOffset: { y: 4000 } } });
    });
    fireEvent.press(tela.getByTestId('pilula-voltar-ao-topo'));
    expect(rolar).toHaveBeenCalledWith({ offset: 0, animated: true });
  });
});

describe('Home na tela: busca e filtros', () => {
  it('a busca ignora acento, soma as lojas que só o servidor achou, e o X traz tudo de volta', () => {
    mockBusca.mockImplementation((termo: string) => ({
      data: termo === 'salao' ? [LOJAS[1], loja('longe', 'Studio Salão Norte')] : undefined,
    }));
    const tela = renderWithProviders(<Home />);
    fireEvent.changeText(tela.getByTestId('busca-home'), 'salao');
    // Com texto, sai da lista de 20 em 20 e usa a inteira.
    expect(mockVitrine).toHaveBeenLastCalledWith(false, 'ALL');
    expect(mockTodas).toHaveBeenLastCalledWith(true);
    expect(lojasNaTela(tela)).toEqual(['longe', 'salao']);

    fireEvent.press(tela.getByLabelText('Limpar a busca'));
    expect(tela.getByTestId('busca-home').props.value).toBe('');
    expect(lojasNaTela(tela)).toEqual(['barba', 'salao']);
  });

  it('a categoria liga num toque, desliga no outro e vai junto no "Ver todos"', () => {
    const tela = renderWithProviders(<Home />);
    fireEvent.press(tela.getByTestId('filtro-BEAUTY_SALON'));
    expect(marcada(tela, 'filtro-BEAUTY_SALON')).toBe(true);
    expect(mockVitrine).toHaveBeenLastCalledWith(true, 'BEAUTY_SALON');
    expect(lojasNaTela(tela)).toEqual(['salao']);
    fireEvent.press(tela.getByTestId('see-all'));
    expect(mockNavigate).toHaveBeenCalledWith('establishmentList', { filter: 'BEAUTY_SALON' });

    fireEvent.press(tela.getByTestId('filtro-BEAUTY_SALON'));
    expect(marcada(tela, 'filtro-BEAUTY_SALON')).toBe(false);
    expect(lojasNaTela(tela)).toEqual(['barba', 'salao']);
  });

  it('o ícone de filtro abre a folha, e a escolha filtra a lista e fica anunciada', () => {
    const tela = renderWithProviders(<Home />);
    expect(tela.queryByTestId('filter-BARBER')).toBeNull();
    fireEvent.press(tela.getByLabelText('Filtrar por categoria'));
    fireEvent.press(tela.getByTestId('filter-BARBER'));
    expect(tela.queryByTestId('filter-BARBER')).toBeNull();
    expect(lojasNaTela(tela)).toEqual(['barba']);
    expect(tela.getByTestId('open-filter').props.accessibilityLabel).toMatch(/^Filtro ativo: /);
  });

  it('a escolha da apresentação filtra só o primeiro Início', () => {
    guardarGostoDoInicio('BEAUTY_SALON');
    const primeira = renderWithProviders(<Home />);
    expect(marcada(primeira, 'filtro-BEAUTY_SALON')).toBe(true);
    expect(lojasNaTela(primeira)).toEqual(['salao']);
    primeira.unmount();

    const segunda = renderWithProviders(<Home />);
    expect(marcada(segunda, 'filtro-BEAUTY_SALON')).toBe(false);
    expect(lojasNaTela(segunda)).toEqual(['barba', 'salao']);
  });

  it('"Pra ontem": quem atende primeiro no topo, com o tempo na linha; "Ver todas" desliga', () => {
    mockPraOntem.mockReturnValue(
      consulta([
        loja('longe', 'Loja Longe', { estimated_wait_minutes: 0, distance_km: 10 }),
        loja('perto', 'Loja Perto', { estimated_wait_minutes: 12, distance_km: 1 }),
      ]),
    );
    const tela = renderWithProviders(<Home />);
    expect(mockPraOntem).toHaveBeenLastCalledWith(false);
    fireEvent.press(tela.getByTestId('pra-ontem'));
    expect(mockPraOntem).toHaveBeenLastCalledWith(true);
    expect(marcada(tela, 'pra-ontem')).toBe(true);
    expect(lojasNaTela(tela)).toEqual(['perto', 'longe']);
    expect(tela.getByText('Atende em ~12 min')).toBeTruthy();
    expect(tela.getByText('Atende em ~30 min')).toBeTruthy();

    fireEvent.press(tela.getByTestId('pra-ontem-sair'));
    expect(marcada(tela, 'pra-ontem')).toBe(false);
    expect(lojasNaTela(tela)).toEqual(['barba', 'salao']);
  });

  it('"Pra ontem" sem loja livre diz isso', () => {
    const tela = renderWithProviders(<Home />);
    fireEvent.press(tela.getByTestId('pra-ontem'));
    expect(tela.getByText('Nenhuma loja aberta e livre agora')).toBeTruthy();
  });
});

describe('Home na tela: a fila e a conta', () => {
  it('na fila: mostra quantos faltam, o tempo e a loja; o toque abre a fila', () => {
    mockFila = { activeQueue: NA_FILA, remaining: 30, isInQueue: true, isLate: false };
    const tela = renderWithProviders(<Home />);
    expect(tela.getByText('VOCÊ ESTÁ NA FILA')).toBeTruthy();
    expect(tela.getByText('Faltam 2')).toBeTruthy();
    fireEvent.press(tela.getByTestId('card-da-fila'));
    expect(mockNavigate).toHaveBeenCalledWith(
      'queueStatus',
      expect.objectContaining({ professionalId: 'p1', establishmentId: 'salao', estimatedWaitMinutes: 30 }),
    );
  });

  it('com a posição escondida pelo profissional, mostra o tempo, não o número', () => {
    mockMostraPosicao = false;
    mockFila = { activeQueue: NA_FILA, remaining: 30, isInQueue: true, isLate: false };
    const tela = renderWithProviders(<Home />);
    expect(tela.queryByText(/^Faltam/)).toBeNull();
    expect(tela.getByText(formatWaitTime(30))).toBeTruthy();
  });

  it('chamado e atrasado continua com o card; sem fila, não há card', () => {
    mockFila = { activeQueue: { ...NA_FILA, position: 1 }, remaining: 0, isInQueue: false, isLate: true };
    const atrasado = renderWithProviders(<Home />);
    expect(atrasado.getByText('VOCÊ FOI CHAMADO')).toBeTruthy();
    expect(atrasado.getByText('É a sua vez')).toBeTruthy();
    atrasado.unmount();

    mockFila = { activeQueue: null, remaining: null, isInQueue: false, isLate: false };
    expect(renderWithProviders(<Home />).queryByTestId('card-da-fila')).toBeNull();
  });

  it('pedido de atendimento esperando resposta aparece, com e sem prazo', () => {
    const pedido = { id: 'c1', professionalId: 'p1', professionalName: 'Bia', establishmentName: 'Salão da Bia', expiraEm: null };
    usePedidoDeCorteStore.setState({ pedidos: [pedido] as never });
    const tela = renderWithProviders(<Home />);
    expect(tela.getByText('Aguardando Bia responder')).toBeTruthy();
    expect(tela.getByText(/o profissional responde quando abrir a agenda/)).toBeTruthy();
    act(() => usePedidoDeCorteStore.setState({ pedidos: [{ ...pedido, expiraEm: Date.now() + 60000 }] as never }));
    expect(tela.getByText(/resposta até /)).toBeTruthy();
  });

  it('"Recentes": o toque reabre a loja; o X tira só o card', () => {
    mockHistorico.mockReturnValue([{ id: 'a1', establishmentId: 'salao', professionalName: 'Bia', endTime: new Date().toISOString() }]);
    const tela = renderWithProviders(<Home />);
    fireEvent.press(tela.getByText('Repetir'));
    expect(mockNavigate).toHaveBeenCalledWith('establishmentDetail', { establishmentId: 'salao', origem: 'recentes' });
    fireEvent.press(tela.getByTestId('repetir-fechar'));
    expect(tela.queryByText('Recentes')).toBeNull();
    expect(lojasNaTela(tela)).toEqual(['barba', 'salao']);
  });

  it('com conta, o avatar leva ao Perfil; sem conta, "Cadastrar" leva ao cadastro', () => {
    const logado = renderWithProviders(<Home />);
    fireEvent.press(logado.getByTestId('profile-icon'));
    expect(mockParentNavigate).toHaveBeenCalledWith('settingsTab', { screen: 'settings' });
    logado.unmount();

    mockAuth = { isAuthenticated: false, accessToken: null, user: null };
    const visitante = renderWithProviders(<Home />);
    expect(visitante.getByText('Estabelecimentos')).toBeTruthy();
    expect(visitante.queryByTestId('profile-icon')).toBeNull();
    fireEvent.press(visitante.getByText('Cadastrar'));
    expect(mockNavigate).toHaveBeenCalledWith('signUp', {});
  });
});
