import { useReducer } from 'react';
import { Alert, Linking, Text } from 'react-native';
import { fireEvent } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { EstablishmentDetail } from '@screens/EstablishmentDetail';

// cobertura-98 (08/10): a tela da loja — carregando, nao achada, com foto, sem
// foto, distancia e avaliacoes, endereco com e sem mapa, menor espera, loja
// fechada e o toque nos profissionais.

const mockNavigate = jest.fn();
const mockToggle = jest.fn();
let mockLoja: Record<string, unknown> | null = null;
let mockCarregando = false;
let mockErro = false;
let mockProfs: unknown[] = [];

jest.mock('expo-secure-store');
// posthog-no-app (DEC-501): o que a tela manda medir; o envio tem teste próprio (medicao.test.ts).
const mockMedir = jest.fn();
jest.mock('@services/medicao', () => ({
  ...jest.requireActual('@services/medicao'),
  medir: (...a: unknown[]) => mockMedir(...a),
}));
let mockParams: Record<string, unknown> = { establishmentId: 'e1' };
// avisar-quando-abrir (CLI-26): o componente usa React Query e tem teste proprio (AvisarQuandoAbrir.test.tsx).
jest.mock('@components/AvisarQuandoAbrir', () => ({ AvisarQuandoAbrir: () => null }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
  useRoute: () => ({ params: mockParams }),
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('@hooks/useQueueSocket', () => ({ useQueueSocket: jest.fn() }));
jest.mock('@stores/favoritesStore', () => ({
  useFavoritesStore: (sel: (s: unknown) => unknown) => sel({ ids: ['e1'], toggleFavorite: mockToggle }),
}));
jest.mock('@stores/authStore', () => ({
  useAuthStore: (sel: (s: unknown) => unknown) => sel({ accessToken: 't', isAuthenticated: true, user: null }),
}));
jest.mock('@hooks/useEstablishments', () => ({
  useEstablishment: () => ({ data: mockLoja, isLoading: mockCarregando, isError: mockErro }),
  useProfessionalsWithQueue: () => ({ data: mockProfs }),
  useEstablishmentHours: () => ({ data: undefined }),
}));
jest.mock('@components/FotoAmpliada', () => {
  const { Text } = jest.requireActual('react-native');
  return { FotoAmpliada: ({ uri }: { uri: string | null }) => (uri ? <Text>{`ampliada:${uri}`}</Text> : null) };
});

jest.setTimeout(90000);

const LOJA = {
  id: 'e1',
  name: 'Barbearia',
  open_status: 'OPEN',
  is_open: true,
  services: [],
  ownerId: 'o1',
  urlImage: 'https://x/foto.jpg',
  status: 'ACTIVE',
  rating_average: 4.5,
  rating_count: 12,
  distance_km: 1.25,
  address: { street: 'Rua A', number: '10', neighborhood: 'Centro', city: 'Campinas', latitude: -22, longitude: -47 },
};

const prof = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  name: `Prof ${id}`,
  specialty: 'barber',
  is_available: true,
  work_status: 'WORKING',
  current_attendance: null,
  waiting_list: [],
  queue_count: 0,
  estimated_wait_minutes: 0,
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockLoja = { ...LOJA };
  mockParams = { establishmentId: 'e1' };
  mockCarregando = false;
  mockErro = false;
  mockProfs = [prof('a', { queue_count: 2, estimated_wait_minutes: 30 }), prof('b', { estimated_wait_minutes: 10, queue_count: 1 })];
});

describe('EstablishmentDetail — estados', () => {
  it('carregando', () => {
    mockCarregando = true;
    const { queryByText } = renderWithProviders(<EstablishmentDetail />);
    expect(queryByText('Barbearia')).toBeNull();
  });

  it('não achada', () => {
    mockErro = true;
    expect(renderWithProviders(<EstablishmentDetail />).getByText('Estabelecimento não encontrado')).toBeTruthy();
  });
});

// A mesma tela desenhada de novo, sem remontar: é o que acontece quando a busca da loja responde.
function TelaQueRedesenha() {
  const [, redesenhar] = useReducer((n: number) => n + 1, 0);
  return (
    <>
      <Text testID="redesenhar" onPress={redesenhar} />
      <EstablishmentDetail />
    </>
  );
}

describe('EstablishmentDetail — medição (DEC-501)', () => {
  it('mede a visita uma vez, quando a loja carrega, com a origem', () => {
    mockParams = { establishmentId: 'e1', origem: 'recentes' };
    mockLoja = null;
    mockCarregando = true;
    const tela = renderWithProviders(<TelaQueRedesenha />);
    expect(mockMedir).not.toHaveBeenCalled();
    mockLoja = { ...LOJA };
    mockCarregando = false;
    fireEvent.press(tela.getByTestId('redesenhar'));
    mockLoja = { ...LOJA, name: 'Outro nome' };
    fireEvent.press(tela.getByTestId('redesenhar'));
    expect(tela.getByText('Outro nome')).toBeTruthy();
    expect(mockMedir.mock.calls).toEqual([['viu_a_loja', { origem: 'recentes', aberta: 'sim' }]]);
  });

  it('loja fechada, vinda de um link de profissional', () => {
    mockParams = { establishmentId: 'e1', profissional: 'a' };
    mockLoja = { ...LOJA, open_status: 'CLOSED', is_open: false };
    renderWithProviders(<EstablishmentDetail />);
    expect(mockMedir).toHaveBeenCalledWith('viu_a_loja', { origem: 'link', aberta: 'nao' });
  });
});

describe('EstablishmentDetail — loja indisponível (DEC-273)', () => {
  it('available: false mostra o aviso, sem a lista e sem os botões de entrar', () => {
    mockLoja = { ...LOJA, available: false };
    const { getByText, getByTestId, queryByTestId, queryByText } = renderWithProviders(<EstablishmentDetail />);
    expect(getByTestId('loja-indisponivel')).toBeTruthy();
    expect(getByText('Loja indisponível no momento')).toBeTruthy();
    expect(getByText('Barbearia')).toBeTruthy();
    expect(queryByTestId('entrar-loja-aberta')).toBeNull();
    expect(queryByTestId('agendar-loja-aberta')).toBeNull();
    expect(queryByText('Quem está atendendo')).toBeNull();
  });

  it('available: true ou ausente segue a tela de sempre', () => {
    mockLoja = { ...LOJA, available: true };
    const { queryByTestId, getByTestId } = renderWithProviders(<EstablishmentDetail />);
    expect(queryByTestId('loja-indisponivel')).toBeNull();
    expect(getByTestId('entrar-loja-aberta')).toBeTruthy();
  });
});

describe('EstablishmentDetail — contatos da loja (DEC-405)', () => {
  it('preenchidos: telefone e Instagram como texto', () => {
    mockLoja = { ...LOJA, phone: '(11) 98888-7777', instagram: 'https://instagram.com/barbearia/' };
    const { getByTestId, getByText } = renderWithProviders(<EstablishmentDetail />);
    expect(getByTestId('telefone-da-loja')).toBeTruthy();
    expect(getByText('(11) 98888-7777')).toBeTruthy();
    expect(getByTestId('instagram-da-loja')).toBeTruthy();
    expect(getByText(/^barbearia/)).toBeTruthy();
  });

  it('vazios: nenhuma das duas linhas', () => {
    mockLoja = { ...LOJA, phone: null, instagram: '  ' };
    const { queryByTestId } = renderWithProviders(<EstablishmentDetail />);
    expect(queryByTestId('telefone-da-loja')).toBeNull();
    expect(queryByTestId('instagram-da-loja')).toBeNull();
  });
});

describe('EstablishmentDetail — com foto', () => {
  it('o nome sobre a foto, avaliações e distância, e a foto ampliada', () => {
    const { getByText, getByTestId } = renderWithProviders(<EstablishmentDetail />);
    expect(getByText('Barbearia')).toBeTruthy();
    expect(getByText(/12 avaliações.*1\.3 km|12 avaliações · 1.3 km/)).toBeTruthy();
    fireEvent.press(getByTestId('foto-da-loja'));
    expect(getByText('ampliada:https://x/foto.jpg')).toBeTruthy();
  });

  it('foto quebrada cai no cabeçalho sem foto', () => {
    const { getByTestId, queryByTestId } = renderWithProviders(<EstablishmentDetail />);
    fireEvent(getByTestId('foto-da-loja-imagem'), 'error', { nativeEvent: { error: 'x' } });
    expect(queryByTestId('foto-da-loja')).toBeNull();
  });

  it('o favorito tira dos favoritos', () => {
    const { getByTestId } = renderWithProviders(<EstablishmentDetail />);
    fireEvent.press(getByTestId('favorite-button'));
    expect(mockToggle).toHaveBeenCalledWith('e1');
  });
});

describe('EstablishmentDetail — sem foto', () => {
  beforeEach(() => {
    mockLoja = { ...LOJA, urlImage: null, rating_count: null, rating_average: null };
  });

  it('só a distância, sem avaliações', () => {
    const { getByText } = renderWithProviders(<EstablishmentDetail />);
    expect(getByText(/1\.3 km|1.3 km/)).toBeTruthy();
  });

  it('sem distância e sem endereço', () => {
    mockLoja = { ...LOJA, urlImage: null, distance_km: null, address: null };
    const { queryByTestId } = renderWithProviders(<EstablishmentDetail />);
    expect(queryByTestId('endereco-da-loja')).toBeNull();
  });
});

describe('EstablishmentDetail — o endereço', () => {
  it('com mapa, o toque abre', () => {
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    const { getByTestId, getByText } = renderWithProviders(<EstablishmentDetail />);
    expect(getByText(/Como chegar/)).toBeTruthy();
    fireEvent.press(getByTestId('endereco-da-loja'));
    expect(abrir).toHaveBeenCalled();
  });
});

describe('EstablishmentDetail — os profissionais', () => {
  it('"Entrar com menor espera" leva ao de menor espera', () => {
    const { getByText } = renderWithProviders(<EstablishmentDetail />);
    fireEvent.press(getByText('Entrar com menor espera'));
    expect(mockNavigate).toHaveBeenCalledWith('serviceSelection', expect.objectContaining({ professionalId: 'b', intencao: 'fila' }));
  });

  it('loja aberta: o Agendar aparece embaixo do botão de entrar e leva ao de menor espera (agendar-some-com-loja-aberta)', () => {
    const { getByTestId } = renderWithProviders(<EstablishmentDetail />);
    fireEvent.press(getByTestId('agendar-loja-aberta'));
    // fluxo-sem-tela-duplicada (André, 03/11): o Agendar leva a intenção; a tela de serviços não pergunta de novo.
    expect(mockNavigate).toHaveBeenCalledWith('serviceSelection', expect.objectContaining({ professionalId: 'b', intencao: 'agendar' }));
  });

  it('sem ninguém trabalhando, o botão não leva a lugar nenhum', () => {
    mockProfs = [prof('c', { work_status: 'OFF' })];
    const { queryByText } = renderWithProviders(<EstablishmentDetail />);
    const botao = queryByText('Entrar com menor espera');
    if (botao) fireEvent.press(botao);
    expect(mockNavigate).not.toHaveBeenCalledWith('serviceSelection', expect.objectContaining({ professionalId: 'c' }));
  });

  // fila-aberta-aparece-fechada (Andre, 18/10): a linha do profissional dizia
  // "Fila fechada" e, logo abaixo, o botão da loja convidava a "Entrar com menor
  // espera" — que levava para o mesmo profissional de fila fechada.
  it('quem trabalha com a fila fechada não é a "menor espera": o botão leva a quem recebe', () => {
    mockProfs = [
      prof('fechada', { accepting_new: false, queue_count: 0, estimated_wait_minutes: 0 }),
      prof('aberta', { accepting_new: true, queue_count: 3, estimated_wait_minutes: 40 }),
    ];
    const { getByText } = renderWithProviders(<EstablishmentDetail />);
    fireEvent.press(getByText('Entrar com menor espera'));
    expect(mockNavigate).toHaveBeenCalledWith(
      'serviceSelection',
      expect.objectContaining({ professionalId: 'aberta', profissionalFora: false }),
    );
  });

  it('todos trabalhando com a fila fechada: não há botão de entrar, só escolher e agendar', () => {
    mockProfs = [prof('a', { accepting_new: false }), prof('b', { accepting_new: false })];
    const { queryByText } = renderWithProviders(<EstablishmentDetail />);
    expect(queryByText('Entrar com menor espera')).toBeNull();
    // fila-fechada-nao-diz-agora (DEC-585): a loja segue aberta, sem prometer entrada na hora.
    expect(queryByText('Aberto agora')).toBeTruthy();
    expect(queryByText('sem espera')).toBeNull();
  });

  // fila-fechada-nao-diz-agora (DEC-585): a linha dizia "Sem fila · Agora · Fila fechada".
  it('fila fechada: a linha não diz "Sem fila", "Agora" nem o tempo; quem já está na fila continua contado', () => {
    mockProfs = [
      prof('vazia', { accepting_new: false, queue_count: 0, estimated_wait_minutes: 0 }),
      prof('andando', { accepting_new: false, queue_count: 2, estimated_wait_minutes: 25 }),
    ];
    const t = renderWithProviders(<EstablishmentDetail />);
    expect(t.getByTestId('fila-fechada-vazia')).toBeTruthy();
    expect(t.getByTestId('fila-fechada-andando')).toBeTruthy();
    expect(t.queryByText('Sem fila')).toBeNull();
    expect(t.queryByText('Agora')).toBeNull();
    expect(t.queryByText(/25 min/)).toBeNull();
    expect(t.getByText('2 na fila')).toBeTruthy();
  });

  it('a menor espera do cabeçalho só conta quem recebe', () => {
    mockProfs = [
      prof('fechada', { accepting_new: false, queue_count: 0, estimated_wait_minutes: 0 }),
      prof('aberta', { accepting_new: true, queue_count: 3, estimated_wait_minutes: 40 }),
    ];
    const { getByText, queryByText } = renderWithProviders(<EstablishmentDetail />);
    expect(getByText(/menor espera 40 min/)).toBeTruthy();
    expect(queryByText('sem espera')).toBeNull();
  });

  it('o profissional com foto amplia a foto; a ⓘ abre as informações', () => {
    mockProfs = [prof('a', { profile_image_url: 'https://x/p.jpg' })];
    const { getByTestId, getByText } = renderWithProviders(<EstablishmentDetail />);
    fireEvent.press(getByTestId('foto-a'));
    expect(getByText('ampliada:https://x/p.jpg')).toBeTruthy();
    fireEvent.press(getByTestId('info-a'));
    expect(mockNavigate).toHaveBeenCalledWith('professionalInfo', expect.objectContaining({ professionalId: 'a' }));
  });

  it('profissional sem os campos opcionais vai com os padrões', () => {
    mockProfs = [{ id: 'z', name: 'Zeca', work_status: 'WORKING' }];
    const { getByTestId } = renderWithProviders(<EstablishmentDetail />);
    fireEvent.press(getByTestId('professional-z'));
    expect(mockNavigate).toHaveBeenCalledWith(
      'serviceSelection',
      expect.objectContaining({ professionalName: 'Zeca', estimatedWaitMinutes: 0, queueCount: 0 }),
    );
  });
});

describe('EstablishmentDetail — fechada', () => {
  it('o selo âmbar AGENDAR na loja e no profissional, e o aviso explica (agendar-ambar)', () => {
    mockLoja = { ...LOJA, open_status: 'CLOSED', is_open: false };
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const { getAllByText, getByTestId } = renderWithProviders(<EstablishmentDetail />);
    expect(getAllByText('AGENDAR').length).toBeGreaterThan(1);
    expect(getByTestId('badge-agendar-loja')).toBeTruthy();
    const fechadas = getAllByText(/Fechada agora/);
    fireEvent.press(fechadas[fechadas.length - 1]);
    expect(alerta).toHaveBeenCalledWith('Fechada agora', expect.any(String));
  });
});
