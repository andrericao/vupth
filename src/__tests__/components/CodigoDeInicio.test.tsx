import { waitFor } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { CodigoDeInicio } from '@components/CodigoDeInicio';
import { useAuthStore } from '@stores/authStore';
import { useCodigoDeInicioStore } from '@stores/codigoDeInicioStore';

const mockBuscar = jest.fn();
jest.mock('@services/codigoDeInicioService', () => ({
  codigoDeInicioService: { buscar: (...a: unknown[]) => mockBuscar(...a) },
}));
let mockLigado = true;
const mockChave = jest.fn();
jest.mock('@hooks/useRecursos', () => ({
  useRecurso: (chave: string) => {
    mockChave(chave);
    return mockLigado;
  },
}));
jest.mock('expo-secure-store');

// codigo-de-inicio (DEC-303): a linha do código na fila.
describe('CodigoDeInicio', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLigado = true;
    useCodigoDeInicioStore.setState({ codigos: {} });
    useAuthStore.setState({ accessToken: 'tk' });
  });

  it('com a chave desligada, nada aparece nem é buscado, mesmo com código guardado (DEC-375)', () => {
    mockLigado = false;
    useCodigoDeInicioStore.setState({ codigos: { a1: '137' } });
    const { queryByTestId } = renderWithProviders(<CodigoDeInicio attendanceId="a1" cor="cor-de-teste" />);
    expect(mockChave).toHaveBeenCalledWith('codigo_de_inicio');
    expect(queryByTestId('codigo-de-inicio')).toBeNull();
    expect(mockBuscar).not.toHaveBeenCalled();
  });

  it('busca o código, guarda no aparelho e mostra', async () => {
    mockBuscar.mockResolvedValue({ data: { code: '042' } });
    const { findByTestId, getByTestId, getByText } = renderWithProviders(<CodigoDeInicio attendanceId="a1" cor="cor-de-teste" />);
    expect((await findByTestId('codigo-de-inicio-valor')).props.accessibilityLabel).toBe('Código de atendimento 0 4 2');
    // DEC-398: uma caixinha por número, com a legenda embaixo.
    expect(['0', '1', '2'].map((i) => getByTestId(`codigo-de-inicio-digito-${i}`))).toHaveLength(3);
    expect(getByText('Código de atendimento')).toBeTruthy();
    expect(mockBuscar).toHaveBeenCalledWith('a1', 'tk');
    expect(useCodigoDeInicioStore.getState().codigos.a1).toBe('042');
  });

  it('com o código guardado, não busca de novo', async () => {
    useCodigoDeInicioStore.setState({ codigos: { a1: '137' } });
    const { getByTestId } = renderWithProviders(<CodigoDeInicio attendanceId="a1" cor="cor-de-teste" />);
    expect(getByTestId('codigo-de-inicio-valor').props.accessibilityLabel).toBe('Código de atendimento 1 3 7');
    expect(mockBuscar).not.toHaveBeenCalled();
  });

  it('sem o código no servidor (antes do BAK-2), nada aparece', async () => {
    mockBuscar.mockRejectedValue({ response: { status: 404 } });
    const { queryByTestId } = renderWithProviders(<CodigoDeInicio attendanceId="a1" cor="cor-de-teste" />);
    await waitFor(() => expect(mockBuscar).toHaveBeenCalled());
    expect(queryByTestId('codigo-de-inicio')).toBeNull();
  });

  it('sem atendimento, nada aparece e nada é buscado', () => {
    const { queryByTestId } = renderWithProviders(<CodigoDeInicio attendanceId={null} cor="cor-de-teste" />);
    expect(queryByTestId('codigo-de-inicio')).toBeNull();
    expect(mockBuscar).not.toHaveBeenCalled();
  });

  it('sem login, não busca', () => {
    useAuthStore.setState({ accessToken: null });
    renderWithProviders(<CodigoDeInicio attendanceId="a1" cor="cor-de-teste" />);
    expect(mockBuscar).not.toHaveBeenCalled();
  });
});
