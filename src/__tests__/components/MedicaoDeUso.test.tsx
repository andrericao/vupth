import { Alert } from 'react-native';
import { act, fireEvent, waitFor } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { MedicaoDeUso } from '@components/MedicaoDeUso';

// posthog-no-app (DEC-493): o interruptor do Perfil.
const mockDisponivel = jest.fn();
const mockLigada = jest.fn();
const mockLigar = jest.fn();
jest.mock('@services/medicao', () => ({
  medicaoDisponivel: () => mockDisponivel(),
  medicaoLigadaPelaPessoa: () => mockLigada(),
  ligarMedicao: (v: boolean) => mockLigar(v),
}));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));

const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

beforeEach(() => {
  jest.clearAllMocks();
  mockDisponivel.mockReturnValue(true);
  mockLigada.mockResolvedValue(true);
  mockLigar.mockResolvedValue(true);
});

it('com a medição desligada no pacote, não aparece', () => {
  mockDisponivel.mockReturnValue(false);
  const { queryByText } = renderWithProviders(<MedicaoDeUso />);
  expect(queryByText('Medição de uso')).toBeNull();
  expect(mockLigada).not.toHaveBeenCalled();
});

it('vem ligada; desligar e religar guarda a escolha', async () => {
  const { getByTestId } = renderWithProviders(<MedicaoDeUso />);
  await waitFor(() => expect(getByTestId('medicao-de-uso').props.disabled).toBe(false));
  expect(getByTestId('medicao-de-uso').props.value).toBe(true);
  await act(async () => void fireEvent(getByTestId('medicao-de-uso'), 'valueChange', false));
  expect(mockLigar).toHaveBeenLastCalledWith(false);
  expect(getByTestId('medicao-de-uso').props.value).toBe(false);
  await act(async () => void fireEvent(getByTestId('medicao-de-uso'), 'valueChange', true));
  expect(mockLigar).toHaveBeenLastCalledWith(true);
  expect(getByTestId('medicao-de-uso').props.value).toBe(true);
  expect(alerta).not.toHaveBeenCalled();
});

it('quem já desligou vê desligada', async () => {
  mockLigada.mockResolvedValue(false);
  const { getByTestId } = renderWithProviders(<MedicaoDeUso />);
  await waitFor(() => expect(getByTestId('medicao-de-uso').props.value).toBe(false));
});

it('o aparelho não guardou: avisa que vale só até fechar', async () => {
  mockLigar.mockResolvedValue(false);
  const { getByTestId } = renderWithProviders(<MedicaoDeUso />);
  await waitFor(() => expect(getByTestId('medicao-de-uso').props.disabled).toBe(false));
  await act(async () => void fireEvent(getByTestId('medicao-de-uso'), 'valueChange', false));
  expect(alerta).toHaveBeenCalledWith('Escolha não guardada', expect.stringContaining('até você fechar o app'));
  expect(getByTestId('medicao-de-uso').props.value).toBe(false);
});
