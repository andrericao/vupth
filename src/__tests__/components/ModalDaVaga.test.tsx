/**
 * A hora e a da loja, e sem o fuso vale Sao Paulo (DEC-519): estes casos sao com o celular la. O CI roda em UTC.
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Sao_Paulo"}
 */
import { Alert } from 'react-native';
import { act, fireEvent, waitFor } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { ModalDaVaga } from '@components/ModalDaVaga';
import { useAuthStore } from '@stores/authStore';
import { useQueueStore } from '@stores/queueStore';
import { useVagaStore } from '@stores/vagaStore';
import { navigateFromNotification } from '@routes/navigationRef';

// vagas-e-monitoramento (CLI-1, DEC-191; Backend f2cf7c1): o convite, o aceite e o "vaga preenchida".
const mockAceitar = jest.fn();
const mockMonitoramentos = jest.fn();
const mockServicos = jest.fn();
jest.mock('@hooks/useFusoDaLoja', () => ({ useFusoDaLoja: () => undefined }));
jest.mock('@services/vagaService', () => ({
  vagaService: {
    aceitar: (...a: unknown[]) => mockAceitar(...a),
    monitoramentos: (...a: unknown[]) => mockMonitoramentos(...a),
  },
}));
jest.mock('@services/establishmentService', () => ({
  establishmentService: { getServiceItemsByProfessional: (...a: unknown[]) => mockServicos(...a) },
}));
jest.mock('@routes/navigationRef', () => ({ navigateFromNotification: jest.fn() }));

const vaga = {
  id: 'v1',
  professionalId: 'p1',
  establishmentId: 'e1',
  startsAt: new Date(2026, 10, 8, 14, 30).toISOString(),
  endsAt: new Date(2026, 10, 8, 15, 10).toISOString(),
  freeMinutes: 40,
  status: 'OPEN',
  mine: false,
};
const abrir = () => act(() => useVagaStore.getState().abrir(vaga));

let alerta: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  useAuthStore.setState({ isAuthenticated: true, accessToken: 'tk' });
  useQueueStore.setState({ activeQueue: null } as never);
  act(() => useVagaStore.getState().fechar());
  mockAceitar.mockResolvedValue({ data: { ...vaga, mine: true } });
  mockMonitoramentos.mockResolvedValue({ data: [{ id: 'w1', establishmentId: 'e1', professionalId: null, serviceType: 'CORTE_TESOURA', until: null, status: 'ACTIVE' }] });
  mockServicos.mockResolvedValue({ data: [{ id: 's9', serviceItemType: 'CORTE_TESOURA', customName: 'Corte', price: 30, estimatedMinutes: 30, weeklyAverageDurationInMinutes: null }] });
});
afterEach(() => alerta.mockRestore());

describe('ModalDaVaga', () => {
  it('sem vaga, nada aparece; com vaga, o horário e os minutos livres', () => {
    const t = renderWithProviders(<ModalDaVaga />);
    expect(t.queryByTestId('vaga-popup')).toBeNull();
    abrir();
    expect(t.getByTestId('vaga-titulo')).toHaveTextContent('Abriu uma vaga às 14:30');
    expect(t.getByTestId('vaga-detalhe')).toHaveTextContent('40 min livres · quem aceitar primeiro leva.');
  });

  it('na fila do profissional: aceita sem serviço e leva à fila', async () => {
    useQueueStore.setState({ activeQueue: { professionalId: 'p1' } } as never);
    const t = renderWithProviders(<ModalDaVaga />);
    abrir();
    await act(async () => {
      fireEvent.press(t.getByTestId('vaga-aceitar'));
    });
    expect(mockAceitar).toHaveBeenCalledWith('v1', 'tk', undefined);
    expect(mockServicos).not.toHaveBeenCalled();
    expect(navigateFromNotification).toHaveBeenCalledWith('fila');
    expect(t.queryByTestId('vaga-popup')).toBeNull();
  });

  it('monitorando: aceita com o serviço do tipo monitorado e leva a Atendimentos', async () => {
    const t = renderWithProviders(<ModalDaVaga />);
    abrir();
    await act(async () => {
      fireEvent.press(t.getByTestId('vaga-aceitar'));
    });
    expect(mockServicos).toHaveBeenCalledWith('p1');
    expect(mockAceitar).toHaveBeenCalledWith('v1', 'tk', 's9');
    expect(navigateFromNotification).toHaveBeenCalledWith('attendances');
  });

  it('monitorando sem serviço que caiba: avisa e não chama o aceite', async () => {
    mockServicos.mockResolvedValue({ data: [] });
    const t = renderWithProviders(<ModalDaVaga />);
    abrir();
    await act(async () => {
      fireEvent.press(t.getByTestId('vaga-aceitar'));
    });
    expect(mockAceitar).not.toHaveBeenCalled();
    expect(alerta).toHaveBeenCalledWith('Vaga', 'O seu serviço não cabe nessa vaga.');
  });

  it('chegou depois: vira "Vaga preenchida" e o Ok fecha', async () => {
    useQueueStore.setState({ activeQueue: { professionalId: 'p1' } } as never);
    mockAceitar.mockRejectedValue({ response: { data: { code: 'VACANCY_FILLED' } } });
    const t = renderWithProviders(<ModalDaVaga />);
    abrir();
    await act(async () => {
      fireEvent.press(t.getByTestId('vaga-aceitar'));
    });
    await waitFor(() => expect(t.getByTestId('vaga-preenchida')).toBeTruthy());
    fireEvent.press(t.getByTestId('vaga-ok'));
    expect(t.queryByTestId('vaga-preenchida')).toBeNull();
  });

  it('outro erro: fecha e mostra a frase', async () => {
    useQueueStore.setState({ activeQueue: { professionalId: 'p1' } } as never);
    mockAceitar.mockRejectedValue({ response: { data: { code: 'VACANCY_TIME_CONFLICT' } } });
    const t = renderWithProviders(<ModalDaVaga />);
    abrir();
    await act(async () => {
      fireEvent.press(t.getByTestId('vaga-aceitar'));
    });
    expect(alerta).toHaveBeenCalledWith('Vaga', 'Você já tem um atendimento nesse horário.');
    expect(t.queryByTestId('vaga-popup')).toBeNull();
  });

  it('Agora não fecha sem chamar o servidor', () => {
    const t = renderWithProviders(<ModalDaVaga />);
    abrir();
    fireEvent.press(t.getByTestId('vaga-agora-nao'));
    expect(mockAceitar).not.toHaveBeenCalled();
    expect(t.queryByTestId('vaga-popup')).toBeNull();
  });
});
