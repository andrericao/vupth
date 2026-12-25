import { act, fireEvent } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { EditCpf } from '@screens/EditCpf';
import { cpfService } from '@services/cpfService';
import { useAuthStore } from '@stores/authStore';
import { useCpfStore } from '@stores/cpfStore';

const mockGoBack = jest.fn();
jest.mock('expo-secure-store');
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: mockGoBack, canGoBack: () => true }),
  useFocusEffect: () => {},
}));
jest.mock('@services/cpfService', () => ({ cpfService: { guardar: jest.fn() } }));
jest.setTimeout(60000);
const guardar = cpfService.guardar as jest.Mock;

// cpf-do-cliente (DEC-520, 522 e 523).
describe('EditCpf', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ accessToken: 'tk' });
    useCpfStore.getState().definir({ required: true, informed: false });
  });
  const digitar = async (tela: ReturnType<typeof renderWithProviders>, cpf: string) => {
    fireEvent.changeText(tela.getByTestId('campo-cpf'), cpf);
    await act(async () => {
      fireEvent.press(tela.getByTestId('salvar-cpf'));
    });
  };

  it('guarda só os números, marca como informado e volta', async () => {
    guardar.mockResolvedValue({ data: { required: true, informed: true } });
    const tela = renderWithProviders(<EditCpf />);
    fireEvent.changeText(tela.getByTestId('campo-cpf'), '52998224725');
    expect(tela.getByTestId('campo-cpf').props.value).toBe('529.982.247-25');
    await digitar(tela, '52998224725');
    expect(guardar).toHaveBeenCalledWith('52998224725', 'tk');
    expect(useCpfStore.getState().situacao).toEqual({ required: true, informed: true });
    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });

  it('dígito errado: nem chama o servidor; o erro some ao digitar de novo', async () => {
    const tela = renderWithProviders(<EditCpf />);
    await digitar(tela, '11111111111');
    expect(tela.getByTestId('erro-cpf')).toHaveTextContent('CPF inválido. Confira os números.');
    expect(guardar).not.toHaveBeenCalled();
    fireEvent.changeText(tela.getByTestId('campo-cpf'), '5');
    expect(tela.queryByTestId('erro-cpf')).toBeNull();
  });

  it('o servidor recusa ou a rede cai: fica na tela, com o erro, e segue como não informado', async () => {
    guardar.mockRejectedValueOnce({ response: { status: 422, data: { code: 'CPF_INVALID' } } });
    const tela = renderWithProviders(<EditCpf />);
    await digitar(tela, '52998224725');
    expect(tela.getByTestId('erro-cpf')).toHaveTextContent('CPF inválido. Confira os números.');
    guardar.mockRejectedValueOnce(new Error('Network Error'));
    await digitar(tela, '52998224725');
    expect(tela.getByTestId('erro-cpf')).toBeTruthy();
    expect(mockGoBack).not.toHaveBeenCalled();
    expect(useCpfStore.getState().situacao?.informed).toBe(false);
  });

  it('exigido, a tela explica para que serve o CPF; a frase da caixa não vem para cá (DEC-536)', () => {
    useCpfStore.getState().definir({ required: true, informed: false });
    const { getByText, queryByText } = renderWithProviders(<EditCpf />);
    expect(getByText(/usado para gerar a cobrança por Pix do pagamento pelo app/)).toBeTruthy();
    expect(queryByText(/Termine o cadastro/)).toBeNull();
  });

  it('com o Asaas desligado, a tela diz que é opcional', () => {
    useCpfStore.getState().definir({ required: false, informed: false });
    const { getByText } = renderWithProviders(<EditCpf />);
    expect(getByText(/quando o pagamento pelo app estiver ligado/)).toBeTruthy();
  });
});
