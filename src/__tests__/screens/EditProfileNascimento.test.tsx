import { Alert } from 'react-native';
import { fireEvent, waitFor } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { EditProfile } from '@screens/EditProfile';
import { profileService } from '@services/profileService';

// data-no-formato-brasileiro (André, 28/11): a data de nascimento aparecia e era digitada no formato
// AAAA-MM-DD (placeholder "1990-01-15"). Agora a tela é dd/mm/aaaa e a API segue recebendo AAAA-MM-DD.

const mockUpdateUser = jest.fn();
let mockUser: Record<string, unknown> = {};

jest.mock('expo-secure-store');
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: jest.fn(), addListener: () => () => {} }),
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
