import { Alert } from 'react-native';
import { fireEvent, waitFor } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { EditPassword } from '@screens/EditPassword';
import { profileService } from '@services/profileService';

// nativewind-no-app-de-teste (DEC-454): Alterar senha no NativeWind segue igual: só salva com as três certas.

const mockGoBack = jest.fn();
const mockUpdateTokens = jest.fn();

jest.mock('expo-secure-store');
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: mockGoBack, addListener: () => () => {} }),
  useFocusEffect: jest.fn(),
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('@services/profileService', () => ({ profileService: { updatePassword: jest.fn() } }));
jest.mock('@stores/authStore', () => ({
  useAuthStore: (seletor: (s: unknown) => unknown) =>
    seletor({ accessToken: 'token', user: { email: 'ana@teste.com' }, updateTokensAndUser: mockUpdateTokens }),
}));

const mockUpdatePassword = profileService.updatePassword as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

const preencher = (tela: ReturnType<typeof renderWithProviders>, atual: string, nova: string, repete = nova) => {
  fireEvent.changeText(tela.getByPlaceholderText('Senha atual'), atual);
  fireEvent.changeText(tela.getByPlaceholderText('Nova senha'), nova);
  fireEvent.changeText(tela.getByPlaceholderText('Confirmar nova senha'), repete);
  fireEvent.press(tela.getByText('Salvar'));
};

describe('EditPassword', () => {
  it.each([
    ['sem a senha atual', '', 'Nova@12345', 'Nova@12345'],
    ['a nova fora das regras', 'Velha@123', 'abc', 'abc'],
    ['a confirmação diferente', 'Velha@123', 'Nova@12345', 'Outra@12345'],
  ])('%s: não chama a API', (_caso, atual, nova, repete) => {
    const tela = renderWithProviders(<EditPassword />);
    preencher(tela, atual, nova, repete);
    expect(mockUpdatePassword).not.toHaveBeenCalled();
  });

  it('tudo certo: vai à API, troca os tokens, avisa e volta', async () => {
    mockUpdatePassword.mockResolvedValue({ data: { tokens: { access: 'a' } } });
    const tela = renderWithProviders(<EditPassword />);
    preencher(tela, 'Velha@123', 'Nova@12345');
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Sucesso', 'Senha atualizada!'));
    expect(mockUpdatePassword).toHaveBeenCalledWith('Velha@123', 'Nova@12345', 'token');
    expect(mockUpdateTokens).toHaveBeenCalledWith({ access: 'a' }, {});
    expect(mockGoBack).toHaveBeenCalled();
  });

  it('a senha atual errada: diz qual é o erro e fica na tela', async () => {
    mockUpdatePassword.mockRejectedValue({ response: { status: 401, data: { code: 'CURRENT_PASSWORD_INVALID' } } });
    const tela = renderWithProviders(<EditPassword />);
    preencher(tela, 'Errada@123', 'Nova@12345');
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Erro', 'Senha atual incorreta.'));
    expect(mockGoBack).not.toHaveBeenCalled();
  });
});
