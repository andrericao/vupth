import { Alert } from 'react-native';
import { fireEvent, waitFor } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { EditProfile } from '@screens/EditProfile';
import { profileService } from '@services/profileService';

// data-no-formato-brasileiro (André, 28/11): a data de nascimento aparecia e era digitada no formato
// AAAA-MM-DD (placeholder "1990-01-15"). Agora a tela é dd/mm/aaaa e a API segue recebendo AAAA-MM-DD.

const mockUpdateUser = jest.fn();
const mockGoBack = jest.fn();
let mockUser: Record<string, unknown> = {};

jest.mock('expo-secure-store');
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: (...a: unknown[]) => mockGoBack(...a), addListener: () => () => {} }),
  useFocusEffect: jest.fn(),
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('@services/profileService', () => ({
  profileService: { updateGeneralInfos: jest.fn() },
}));
jest.mock('@stores/authStore', () => ({
  useAuthStore: (seletor: (s: unknown) => unknown) =>
    seletor({ accessToken: 'token', user: mockUser, updateUser: mockUpdateUser }),
}));

const mockUpdate = profileService.updateGeneralInfos as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockUser = { first_name: 'Ana', birth_date: '1990-03-05' };
  mockUpdate.mockImplementation(async (payload: Record<string, string>) => ({ data: { ...payload } }));
});

describe('EditProfile — data de nascimento no formato brasileiro', () => {
  it('mostra a data gravada como dd/mm/aaaa, com o placeholder brasileiro', () => {
    const { getByTestId, getByPlaceholderText } = renderWithProviders(<EditProfile />);
    expect(getByTestId('perfil-nascimento').props.value).toBe('05/03/1990');
    expect(getByPlaceholderText('dd/mm/aaaa')).toBeTruthy();
  });

  it('a máscara põe as barras ao digitar e a API recebe AAAA-MM-DD', async () => {
    mockUser = { first_name: 'Ana', birth_date: null };
    const tela = renderWithProviders(<EditProfile />);
    fireEvent.changeText(tela.getByTestId('perfil-nascimento'), '25121990');
    expect(tela.getByTestId('perfil-nascimento').props.value).toBe('25/12/1990');
    fireEvent.press(tela.getByText('Salvar'));
    await waitFor(() => expect(mockUpdate).toHaveBeenCalled());
    expect(mockUpdate.mock.calls[0][0].birth_date).toBe('1990-12-25');
    expect(mockUpdateUser).toHaveBeenCalledWith(expect.objectContaining({ birth_date: '1990-12-25' }));
  });

  it('data inválida não vai à API e explica o formato', () => {
    const tela = renderWithProviders(<EditProfile />);
    fireEvent.changeText(tela.getByTestId('perfil-nascimento'), '31021990');
    fireEvent.press(tela.getByText('Salvar'));
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenCalledWith('Data de nascimento inválida', 'Use dia, mês e ano: dd/mm/aaaa.');
  });

  it('sem data, salva o resto sem mandar birth_date', async () => {
    mockUser = { first_name: 'Ana', birth_date: null };
    const tela = renderWithProviders(<EditProfile />);
    fireEvent.press(tela.getByText('Salvar'));
    await waitFor(() => expect(mockUpdate).toHaveBeenCalled());
    expect(mockUpdate.mock.calls[0][0]).not.toHaveProperty('birth_date');
  });
});

// varredura-de-qa (DEC-488): perfil vazio, um campo so e erro ao salvar.
describe('EditProfile — salvar', () => {
  it('perfil vazio: os campos nascem vazios e só vai o que foi preenchido', async () => {
    mockUser = {};
    const tela = renderWithProviders(<EditProfile />);
    expect(tela.getByPlaceholderText('Nome').props.value).toBe('');
    expect(tela.getByTestId('perfil-nascimento').props.value).toBe('');
    fireEvent.changeText(tela.getByPlaceholderText('Sobrenome'), 'Lima');
    fireEvent.press(tela.getByText('Salvar'));
    await waitFor(() => expect(mockUpdate).toHaveBeenCalledWith({ last_name: 'Lima' }, 'token'));
  });

  it('todos os campos: vão com o nome da API; guarda a resposta do servidor e volta', async () => {
    mockUser = {};
    const doServidor = { first_name: 'Ana', last_name: 'Lima', phone: '11988887777', birth_date: '1990-12-25', gender: 'NON_BINARY', profile_image_url: 'https://x/f.jpg' };
    mockUpdate.mockResolvedValue({ data: doServidor });
    const tela = renderWithProviders(<EditProfile />);
    fireEvent.changeText(tela.getByPlaceholderText('Nome'), 'ana');
    fireEvent.changeText(tela.getByPlaceholderText('Sobrenome'), 'lima');
    fireEvent.changeText(tela.getByPlaceholderText('11999998888'), '11988887777');
    fireEvent.changeText(tela.getByTestId('perfil-nascimento'), '25121990');
    fireEvent.press(tela.getByText('Não-binário'));
    fireEvent.press(tela.getByText('Salvar'));
    await waitFor(() => expect(mockGoBack).toHaveBeenCalledTimes(1));
    expect(mockUpdate).toHaveBeenCalledWith(
      { first_name: 'ana', last_name: 'lima', phone: '11988887777', birth_date: '1990-12-25', gender: 'NON_BINARY' }, 'token',
    );
    expect(mockUpdateUser).toHaveBeenCalledWith(doServidor);
    expect(Alert.alert).toHaveBeenCalledWith('Sucesso', 'Dados atualizados!');
  });

  it('erro ao salvar: avisa, não muda o perfil, fica na tela com o que foi digitado e deixa tentar de novo', async () => {
    mockUpdate.mockRejectedValueOnce(new Error('rede'));
    const tela = renderWithProviders(<EditProfile />);
    fireEvent.changeText(tela.getByPlaceholderText('Nome'), 'Bia');
    fireEvent.press(tela.getByText('Salvar'));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Erro', expect.any(String)));
    expect(mockUpdateUser).not.toHaveBeenCalled();
    expect(mockGoBack).not.toHaveBeenCalled();
    expect(tela.getByPlaceholderText('Nome').props.value).toBe('Bia');
    fireEvent.press(await tela.findByText('Salvar'));
    await waitFor(() => expect(mockUpdateUser).toHaveBeenCalledWith(expect.objectContaining({ first_name: 'Bia' })));
  });
});
