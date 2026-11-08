import { Alert } from 'react-native';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { renderWithProviders } from '../utils/renderWithProviders';
import { CartoesDeEncaixe } from '@components/CartoesDeEncaixe';
import { encaixeService } from '@services/encaixeService';
import { recursosService } from '@services/recursosService';
import { useAuthStore } from '@stores/authStore';
import { useEncaixeStore } from '@stores/encaixeStore';

// pedir-encaixe (CLI-25, mockup ③, DEC-143): o card "Encaixe" em Atendimentos, atras da chave 'encaixe' (DEC-190).
jest.mock('expo-secure-store');
jest.mock('@services/recursosService', () => ({ recursosService: { meus: jest.fn() } }));
jest.mock('@services/encaixeService', () => ({
  encaixeService: { listar: jest.fn(), aceitar: jest.fn(), contrapor: jest.fn(), cancelar: jest.fn() },
}));
jest.setTimeout(30000);

const recursos = recursosService.meus as jest.Mock;
const listar = encaixeService.listar as jest.Mock;
const hoje16 = new Date(2026, 10, 8, 16, 0).toISOString();
const pendente = { id: 'f1', status: 'PENDING', ahead_count: 2, desired_time: hoje16, current_extra: 10, client_id: 'u1' };
const contraproposta = { ...pendente, id: 'f2', status: 'COUNTERED', current_extra: 15 };

function montar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderWithProviders(
    <QueryClientProvider client={client}>
      <CartoesDeEncaixe />
    </QueryClientProvider>,
  );
}

let alerta: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ accessToken: 'tok', user: { id: 'u1' } } as never);
  useEncaixeStore.setState({ lembrancas: { f2: { loja: 'Studio Beleza Total', ofertaDoCliente: 10 } } });
  recursos.mockResolvedValue({ data: { enabled: ['encaixe'] } });
  listar.mockResolvedValue({ data: [pendente, contraproposta, { ...pendente, id: 'f3', status: 'ACCEPTED' }, { ...pendente, id: 'f4', establishment_name: 'Barbearia do Ricardo' }] });
  alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => alerta.mockRestore());

describe('CartoesDeEncaixe', () => {
  it('chave desligada: não busca nem mostra nada', async () => {
    recursos.mockResolvedValue({ data: { enabled: [] } });
    const t = montar();
    await waitFor(() => expect(recursos).toHaveBeenCalled());
    expect(listar).not.toHaveBeenCalled();
    expect(t.queryByTestId('encaixes')).toBeNull();
  });

  it('chave ligada: um card por pedido aberto; o decidido some', async () => {
    const t = montar();
    await waitFor(() => expect(t.getByTestId('encaixe-f1')).toBeTruthy());
    expect(t.queryByTestId('encaixe-f3')).toBeNull();
    expect(t.getByTestId('encaixe-estado-f1').props.children).toBe('Aguardando');
    expect(t.getByTestId('encaixe-onde-f1').props.children).toBe('hoje, 16:00');
    expect(t.getByTestId('encaixe-onde-f4').props.children).toBe('Barbearia do Ricardo · hoje, 16:00');
    expect(t.getByTestId('encaixe-estado-f2').props.children).toBe('Contraproposta');
    expect(t.getByTestId('encaixe-onde-f2').props.children).toBe('Studio Beleza Total · hoje, 16:00');
    expect(t.getByTestId('encaixe-valor-f2').props.children).toBe('R$ 15,00 a mais (você ofereceu R$ 10,00)');
  });

  it('aguardando: Cancelar pedido chama o servidor', async () => {
    (encaixeService.cancelar as jest.Mock).mockResolvedValue({ data: {} });
    const t = montar();
    await waitFor(() => t.getByTestId('encaixe-cancelar-f1'));
    fireEvent.press(t.getByTestId('encaixe-cancelar-f1'));
    await waitFor(() => expect(encaixeService.cancelar).toHaveBeenCalledWith('f1', 'tok'));
  });

  it('contraproposta: Aceitar entra na fila e avisa', async () => {
    (encaixeService.aceitar as jest.Mock).mockResolvedValue({ data: {} });
    const t = montar();
    await waitFor(() => t.getByTestId('encaixe-aceitar-f2'));
    fireEvent.press(t.getByTestId('encaixe-aceitar-f2'));
    await waitFor(() => expect(encaixeService.aceitar).toHaveBeenCalledWith('f2', 'tok'));
    await waitFor(() => expect(alerta).toHaveBeenCalledWith('Encaixe aceito', expect.stringContaining('fila')));
  });

  it('contraproposta: Contrapor abre o valor e envia; o card lembra a oferta', async () => {
    (encaixeService.contrapor as jest.Mock).mockResolvedValue({ data: {} });
    const t = montar();
    await waitFor(() => t.getByTestId('encaixe-contrapor-f2'));
    fireEvent.press(t.getByTestId('encaixe-contrapor-f2'));
    fireEvent.press(t.getByTestId('encaixe-sugestao-5'));
    fireEvent.press(t.getByTestId('encaixe-enviar'));
    await waitFor(() => expect(encaixeService.contrapor).toHaveBeenCalledWith('f2', 5, 'tok'));
    await waitFor(() => expect(useEncaixeStore.getState().lembrancas.f2.ofertaDoCliente).toBe(5));
  });

  it('Desistir: a recusa do servidor vira frase', async () => {
    (encaixeService.cancelar as jest.Mock).mockRejectedValue({ response: { data: { code: 'FIT_IN_CLOSED' } } });
    const t = montar();
    await waitFor(() => t.getByTestId('encaixe-desistir-f2'));
    fireEvent.press(t.getByTestId('encaixe-desistir-f2'));
    await waitFor(() => expect(alerta).toHaveBeenCalledWith('Encaixe', 'Este pedido já foi decidido ou venceu.'));
  });
});
