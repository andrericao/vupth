import { Alert } from 'react-native';
import { fireEvent, waitFor } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { EditEmail } from '@screens/EditEmail';
import { profileService } from '@services/profileService';

// nativewind-no-app-de-teste (DEC-454): Alterar e-mail no NativeWind segue igual — mostra o atual, salva o novo.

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
jest.mock('@services/profileService', () => ({ profileService: { updateEmail: jest.fn() } }));
jest.mock('@stores/authStore', () => ({
  useAuthStore: (seletor: (s: unknown) => unknown) =>
    seletor({ accessToken: 'token', user: { email: 'ana@teste.com' }, updateTokensAndUser: mockUpdateTokens }),
}));

const mockUpdateEmail = profileService.updateEmail as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

describe('EditEmail', () => {
  it('mostra o e-mail atual e o campo já preenchido', () => {
    const tela = renderWithProviders(<EditEmail />);
    expect(tela.getByTestId('email-atual')).toHaveTextContent('ana@teste.com');
    expect(tela.getByText('E-mail atual')).toBeTruthy();
    expect(tela.getByPlaceholderText('novo@email.com').props.value).toBe('ana@teste.com');
  });

  it('o mesmo e-mail só volta, sem chamar a API', () => {
    const tela = renderWithProviders(<EditEmail />);
    fireEvent.press(tela.getByText('Salvar'));
    expect(mockUpdateEmail).not.toHaveBeenCalled();
    expect(mockGoBack).toHaveBeenCalled();
  });

  it('o novo e-mail vai à API, troca os tokens e avisa', async () => {
    mockUpdateEmail.mockResolvedValue({ data: { tokens: { access: 'a' }, user: { email: 'novo@teste.com' } } });
    const tela = renderWithProviders(<EditEmail />);
    fireEvent.changeText(tela.getByPlaceholderText('novo@email.com'), ' novo@teste.com ');
    fireEvent.press(tela.getByText('Salvar'));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Sucesso', 'E-mail atualizado!'));
    expect(mockUpdateEmail).toHaveBeenCalledWith('novo@teste.com', 'token');
    expect(mockUpdateTokens).toHaveBeenCalledWith({ access: 'a' }, { email: 'novo@teste.com' });
    expect(mockGoBack).toHaveBeenCalled();
  });

  it('erro da API: avisa e fica na tela', async () => {
    mockUpdateEmail.mockRejectedValue(new Error('falhou'));
    const tela = renderWithProviders(<EditEmail />);
    fireEvent.changeText(tela.getByPlaceholderText('novo@email.com'), 'outro@teste.com');
    fireEvent.press(tela.getByText('Salvar'));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Erro', expect.any(String)));
    expect(mockGoBack).not.toHaveBeenCalled();
  });
});
