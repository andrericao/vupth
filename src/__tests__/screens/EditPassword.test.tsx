import { act, fireEvent } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { EditPassword } from '@screens/EditPassword';

// faltas-de-teste, lote 6: a tela Alterar senha não tinha teste de comportamento.
const mockGoBack = jest.fn();
const mockTokens = jest.fn();
const mockTrocar = jest.fn();

jest.mock('expo-secure-store');
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: (efeito: () => void) => jest.requireActual('react').useEffect(efeito, []),
  useNavigation: () => ({ navigate: jest.fn(), goBack: mockGoBack }),
}));
jest.mock('@stores/authStore', () => ({
  useAuthStore: (sel: (s: unknown) => unknown) => sel({ accessToken: 'tk', updateTokensAndUser: mockTokens }),
}));
jest.mock('@services/profileService', () => ({
  profileService: { updatePassword: (...a: unknown[]) => mockTrocar(...a) },
}));

jest.setTimeout(90000);

let alerta: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => alerta.mockRestore());

async function salvar(atual: string, nova: string, confirma = nova) {
  const { getByPlaceholderText, getByText } = renderWithProviders(<EditPassword />);
  fireEvent.changeText(getByPlaceholderText('Senha atual'), atual);
  fireEvent.changeText(getByPlaceholderText('Nova senha'), nova);
  fireEvent.changeText(getByPlaceholderText('Confirmar nova senha'), confirma);
  await act(async () => {
    fireEvent.press(getByText('Salvar'));
  });
}

describe('Alterar senha', () => {
  it('troca, guarda os tokens novos, avisa e volta', async () => {
    mockTrocar.mockResolvedValue({ data: { tokens: { access_token: 'novo' } } });
    await salvar('Velha@1', 'Nova@123');
    expect(mockTrocar).toHaveBeenCalledWith('Velha@1', 'Nova@123', 'tk');
    expect(mockTokens).toHaveBeenCalledWith({ access_token: 'novo' }, {});
    expect(alerta).toHaveBeenCalledWith('Sucesso', 'Senha atualizada!');
    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['sem a senha atual', '', 'Nova@123', 'Nova@123'],
    ['senha fraca', 'Velha@1', 'nova123', 'nova123'],
    ['confirmação diferente', 'Velha@1', 'Nova@123', 'Nova@124'],
  ])('%s: não chama o servidor', async (_caso, atual, nova, confirma) => {
    await salvar(atual, nova, confirma);
    expect(mockTrocar).not.toHaveBeenCalled();
  });

  it.each([
    ['senha atual errada', { code: 'CURRENT_PASSWORD_INVALID' }, 'Senha atual incorreta.'],
    [
      'longa demais para o servidor',
      { code: 'PASSWORD_TOO_LONG', message: 'A senha precisa ter de 6 a 64 caracteres (acentos contam dois).' },
      'A senha precisa ter de 6 a 64 caracteres (acentos contam dois).',
    ],
    ['sem explicação', {}, 'Erro ao atualizar senha'],
  ])('%s: diz o motivo e fica na tela', async (_caso, data, texto) => {
    mockTrocar.mockRejectedValue({ response: { status: 422, data } });
    await salvar('Velha@1', 'Nova@123');
    expect(alerta).toHaveBeenCalledWith('Erro', texto);
    expect(mockTokens).not.toHaveBeenCalled();
    expect(mockGoBack).not.toHaveBeenCalled();
  });
});
