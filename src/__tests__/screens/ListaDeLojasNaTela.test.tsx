import { FlatList } from 'react-native';
import { fireEvent } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { EstablishmentList } from '@screens/EstablishmentList';

// recursos-sem-teste (CLI-30, DEC-592): a lista de lojas nao era montada por teste nenhum; so se conferia o texto do
// arquivo. Aqui a tela e montada e tocada; so os dados (hook) sao de mentira.

const mockNavigate = jest.fn();
const mockMarcar = jest.fn();
const mockLojas = jest.fn();
let mockParams: Record<string, unknown> | undefined;

jest.mock('expo-secure-store');
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
  useRoute: () => ({ params: mockParams }),
}));
jest.mock('@hooks/useEstablishments', () => ({ useEstablishments: () => mockLojas() }));
jest.mock('@domain/establishment/posicaoNaLista', () => ({ marcarPosicaoNaLista: (...a: unknown[]) => mockMarcar(...a) }));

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

const consulta = (data: unknown[] | undefined, over: Record<string, unknown> = {}) => ({
  data,
  isLoading: false,
  isError: false,
  isRefetching: false,
  refetch: jest.fn(),
  frescos: true,
  ...over,
});

// A fechada vem primeiro e a de menor espera por ultimo: a ordem da tela nao pode ser a que chegou.
const FECHADA = loja('fechada', 'Barbearia do Porto', {
  open_status: 'CLOSED', is_open: false, estimated_wait_minutes: null, distance_km: 0.2, available_professionals: 1,
});
const LONGE = loja('longe', 'Barbearia Central', { estimated_wait_minutes: 5, distance_km: 8 });
const PERTO = loja('perto', 'Salão da Bia', {
  estimated_wait_minutes: 20, distance_km: 0.4, serviceType: 'BEAUTY_SALON', services: ['BEAUTY_SALON'],
});
const LOJAS = [FECHADA, PERTO, LONGE];

type Tela = ReturnType<typeof renderWithProviders>;
const abrir = (q = consulta(LOJAS)) => {
  mockLojas.mockReturnValue(q);
  return renderWithProviders(<EstablishmentList />);
};
const ordem = (tela: Tela) => (tela.UNSAFE_getByType(FlatList).props.data as { id: string }[]).map((l) => l.id);

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = undefined;
});

describe('Lista de lojas, montada e tocada', () => {
  it('mostra as abertas pela menor espera e a fechada por último, com Agendar', () => {
    const tela = abrir();
    expect(ordem(tela)).toEqual(['longe', 'perto', 'fechada']);
    expect(tela.getByText('2 abertas agora')).toBeTruthy();
    expect(tela.getByTestId('agendar-fechada')).toBeTruthy();
    expect(tela.queryByTestId('agendar-longe')).toBeNull();
  });

  it('o botão de ordenar troca para a mais perto e volta, sem subir a fechada', () => {
    const tela = abrir();
    fireEvent.press(tela.getByTestId('sort-toggle'));
    expect(tela.getByText('Mais perto')).toBeTruthy();
    expect(ordem(tela)).toEqual(['perto', 'longe', 'fechada']);
    fireEvent.press(tela.getByTestId('sort-toggle'));
    expect(tela.getByText('Menor espera')).toBeTruthy();
    expect(ordem(tela)).toEqual(['longe', 'perto', 'fechada']);
  });

  it('sem distância em nenhuma loja, não oferece ordenar', () => {
    const tela = abrir(consulta([loja('a', 'A'), loja('b', 'B')]));
    expect(tela.queryByTestId('sort-toggle')).toBeNull();
  });

  it('o atalho abre a loja de menor espera e não marca posição na lista', () => {
    const tela = abrir();
    expect(tela.getByText(/^Barbearia Central · /)).toBeTruthy();
    fireEvent.press(tela.getByTestId('shortest-wait-shortcut'));
    expect(mockNavigate).toHaveBeenCalledWith('establishmentDetail', { establishmentId: 'longe', origem: 'busca' });
    expect(mockMarcar).not.toHaveBeenCalled();
  });

  it('tocar na linha abre a loja e guarda a posição em que ela estava', () => {
    const tela = abrir();
    fireEvent.press(tela.getByTestId('establishment-fechada'));
    expect(mockMarcar).toHaveBeenCalledWith('fechada', 2);
    expect(mockNavigate).toHaveBeenCalledWith('establishmentDetail', { establishmentId: 'fechada', origem: 'busca' });
  });

  it('a busca acha sem acento e diz quando não achou', () => {
    const tela = abrir();
    const campo = tela.getByPlaceholderText('Buscar pelo nome');
    fireEvent.changeText(campo, 'salao');
    expect(ordem(tela)).toEqual(['perto']);
    expect(tela.getByText('1 aberta agora')).toBeTruthy();
    fireEvent.changeText(campo, 'padaria');
    expect(ordem(tela)).toEqual([]);
    expect(tela.getByText('Nada encontrado para essa busca')).toBeTruthy();
    expect(tela.queryByTestId('shortest-wait-shortcut')).toBeNull();
  });

  it('com a categoria da rota, mostra só quem a oferece', () => {
    mockParams = { filter: 'BEAUTY_SALON' };
    expect(ordem(abrir())).toEqual(['perto']);
  });

  it('só com lojas fechadas: "Nenhuma aberta agora", sem atalho, e a loja continua na lista', () => {
    const tela = abrir(consulta([FECHADA]));
    expect(tela.getByText('Nenhuma aberta agora')).toBeTruthy();
    expect(tela.queryByTestId('shortest-wait-shortcut')).toBeNull();
    expect(tela.getByTestId('establishment-fechada')).toBeTruthy();
  });

  it('a loja fechada sem profissional com serviço não aparece', () => {
    expect(ordem(abrir(consulta([PERTO, { ...FECHADA, available_professionals: 0 }])))).toEqual(['perto']);
  });

  it('com a lista salva, ainda não confirmada, não diz a espera nem oferece o atalho (DEC-148)', () => {
    const tela = abrir(consulta(LOJAS, { frescos: false }));
    expect(tela.getByTestId('skeleton-status-longe')).toBeTruthy();
    expect(tela.getByTestId('skeleton-status-fechada')).toBeTruthy();
    expect(tela.queryByText(/^Fila de/)).toBeNull();
    expect(tela.queryByTestId('agendar-fechada')).toBeNull();
    expect(tela.queryByTestId('shortest-wait-shortcut')).toBeNull();
  });

  it('carregando não mostra lista nem erro; com erro, avisa; vazia, diz que não há lojas', () => {
    const carregando = abrir(consulta(undefined, { isLoading: true }));
    expect(carregando.UNSAFE_queryByType(FlatList)).toBeNull();
    expect(carregando.queryByText('Erro ao carregar estabelecimentos')).toBeNull();
    carregando.unmount();

    const erro = abrir(consulta(undefined, { isError: true }));
    expect(erro.getByText('Erro ao carregar estabelecimentos')).toBeTruthy();
    erro.unmount();

    expect(abrir(consulta([])).getByText('Nenhum estabelecimento por aqui')).toBeTruthy();
  });

  it('puxar a lista busca de novo', () => {
    const q = consulta(LOJAS);
    const tela = abrir(q);
    tela.UNSAFE_getByType(FlatList).props.refreshControl.props.onRefresh();
    expect(q.refetch).toHaveBeenCalledTimes(1);
  });
});
