/**
 * A hora e a da loja, e sem o fuso vale Sao Paulo (DEC-519): estes casos sao com o celular la. O CI roda em UTC.
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Sao_Paulo"}
 */
import { Alert } from 'react-native';
import { act, fireEvent, waitFor } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { ModalDeQuedaBrusca } from '@components/ModalDeQuedaBrusca';
import { useAuthStore } from '@stores/authStore';
import { useQuedaBruscaStore } from '@stores/quedaBruscaStore';
import { useQueueStore } from '@stores/queueStore';
import { abrirMudarMinhaVez, navigateFromNotification } from '@routes/navigationRef';

const mockAck = jest.fn();
const mockNeed = jest.fn();
const mockPass = jest.fn();
jest.mock('@hooks/useFusoDaLoja', () => ({ useFusoDaLoja: () => undefined }));
jest.mock('@services/suddenDropService', () => ({
  suddenDropService: {
    ack: (...a: unknown[]) => mockAck(...a),
    needTime: (...a: unknown[]) => mockNeed(...a),
    passTurn: (...a: unknown[]) => mockPass(...a),
  },
}));
jest.mock('@routes/navigationRef', () => ({
  abrirMudarMinhaVez: jest.fn(),
  navigateFromNotification: jest.fn(),
}));

const abrir = (janelaAte: number | null) =>
  act(() => {
    useQuedaBruscaStore.getState().abrir({ attendanceId: 'a1', horario: new Date(2026, 9, 29, 14, 40).getTime(), janelaAte });
  });

describe('ModalDeQuedaBrusca (DEC-128)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ isAuthenticated: true, accessToken: 'tk' });
    act(() => useQuedaBruscaStore.getState().fechar());
  });

  it('sem queda aberta, nada aparece', () => {
    const t = renderWithProviders(<ModalDeQuedaBrusca />);
    expect(t.queryByTestId('queda-brusca-popup')).toBeNull();
  });

  it('o popup é enxuto: só o horário, o Ok e o Preciso de mais tempo', () => {
    const t = renderWithProviders(<ModalDeQuedaBrusca />);
    abrir(Date.now() + 20 * 60_000);
    expect(t.getByTestId('queda-brusca-titulo')).toHaveTextContent('Sua vez adiantou para 14:40!');
    expect(t.getByTestId('queda-brusca-ok')).toBeTruthy();
    expect(t.getByTestId('queda-brusca-mais-tempo')).toBeTruthy();
    expect(t.queryByText(/20 min/)).toBeNull();
  });

  it('Ok confirma o horário pela API e fecha', async () => {
    mockAck.mockResolvedValue({ data: {} });
    const t = renderWithProviders(<ModalDeQuedaBrusca />);
    abrir(null);
    fireEvent.press(t.getByTestId('queda-brusca-ok'));
    await waitFor(() => expect(mockAck).toHaveBeenCalledWith('a1', 'tk'));
    await waitFor(() => expect(useQuedaBruscaStore.getState().queda).toBeNull());
  });

  it('Preciso de mais tempo abre as 4 opções, com o cronômetro da janela', async () => {
    mockNeed.mockResolvedValue({ data: { attendance_id: 'a1', window_until: new Date(Date.now() + 19 * 60_000 + 30_000).toISOString(), options: [] } });
    const t = renderWithProviders(<ModalDeQuedaBrusca />);
    abrir(null);
    fireEvent.press(t.getByTestId('queda-brusca-mais-tempo'));
    expect(await t.findByTestId('more-option-trocar')).toBeTruthy();
    expect(t.getByTestId('more-option-passar')).toBeTruthy();
    expect(t.getByTestId('more-option-final')).toBeTruthy();
    expect(t.getByTestId('more-option-sair')).toBeTruthy();
    expect(t.getByText(/Decida em até 19:/)).toBeTruthy();
  });

  it('sem janela (espera nova de 1 h ou mais): sem cronômetro e sem a promessa de ficar sem multa', async () => {
    mockNeed.mockResolvedValue({ data: { attendance_id: 'a1', window_until: null, options: [] } });
    const t = renderWithProviders(<ModalDeQuedaBrusca />);
    abrir(null);
    fireEvent.press(t.getByTestId('queda-brusca-mais-tempo'));
    await t.findByTestId('more-option-sair');
    expect(t.queryByText(/Decida em até/)).toBeNull();
    expect(t.queryByText(/Sem multa dentro da janela/)).toBeNull();
    expect(t.getByText('Você perde a sua vez')).toBeTruthy();
  });

  it('Passar a vez propõe a troca ao próximo e avisa que ele precisa aceitar', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockNeed.mockResolvedValue({ data: { attendance_id: 'a1', window_until: null, options: [] } });
    mockPass.mockResolvedValue({ data: {} });
    const t = renderWithProviders(<ModalDeQuedaBrusca />);
    abrir(null);
    fireEvent.press(t.getByTestId('queda-brusca-mais-tempo'));
    fireEvent.press(await t.findByTestId('more-option-passar'));
    await waitFor(() => expect(mockPass).toHaveBeenCalledWith('a1', 'tk'));
    await waitFor(() => expect(alerta).toHaveBeenCalledWith('Pedido enviado', expect.stringContaining('precisa aceitar')));
    expect(useQuedaBruscaStore.getState().queda).toBeNull();
    alerta.mockRestore();
  });

  it('erro ao confirmar avisa e mantém o popup aberto', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockAck.mockRejectedValue(new Error('x'));
    const t = renderWithProviders(<ModalDeQuedaBrusca />);
    abrir(null);
    fireEvent.press(t.getByTestId('queda-brusca-ok'));
    await waitFor(() => expect(alerta).toHaveBeenCalled());
    expect(useQuedaBruscaStore.getState().queda).not.toBeNull();
    alerta.mockRestore();
  });

  // varredura-de-qa (DEC-488): as opcoes que nao tinham caso.
  describe('as 4 opções', () => {
    const FILA = { attendanceId: 'a1', professionalId: 'p1', establishmentId: 'e1', professionalName: 'Carlos', establishmentName: 'Barbearia' };
    let alerta: jest.SpyInstance;
    beforeEach(() => {
      alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
      act(() => useQueueStore.setState({ activeQueue: FILA as never }));
    });
    afterEach(() => {
      alerta.mockRestore();
      act(() => useQueueStore.setState({ activeQueue: null }));
    });

    async function nasOpcoes(janela: string | null = null) {
      mockNeed.mockResolvedValue({ data: { attendance_id: 'a1', window_until: janela, options: [] } });
      const t = renderWithProviders(<ModalDeQuedaBrusca />);
      abrir(null);
      fireEvent.press(t.getByTestId('queda-brusca-mais-tempo'));
      await t.findByTestId('more-option-trocar');
      return t;
    }

    it.each(['trocar', 'final'])('"%s" fecha o popup e abre o Mudar minha vez do mesmo profissional', async (opcao) => {
      const t = await nasOpcoes();
      fireEvent.press(t.getByTestId(`more-option-${opcao}`));
      expect(abrirMudarMinhaVez).toHaveBeenCalledWith({
        professionalId: 'p1', establishmentId: 'e1', professionalName: 'Carlos', establishmentName: 'Barbearia',
      });
      expect(navigateFromNotification).not.toHaveBeenCalled();
      expect(useQuedaBruscaStore.getState().queda).toBeNull();
    });

    it('trocar sem a fila no aparelho: leva à fila, sem abrir a troca com dados vazios', async () => {
      act(() => useQueueStore.setState({ activeQueue: null }));
      const t = await nasOpcoes();
      fireEvent.press(t.getByTestId('more-option-trocar'));
      expect(abrirMudarMinhaVez).not.toHaveBeenCalled();
      expect(navigateFromNotification).toHaveBeenCalledWith('fila');
    });

    it('sair dentro da janela: diz que é sem multa e só leva à fila, onde a saída se confirma', async () => {
      const t = await nasOpcoes(new Date(Date.now() + 10 * 60_000).toISOString());
      expect(t.getByText('Sem multa dentro da janela')).toBeTruthy();
      fireEvent.press(t.getByTestId('more-option-sair'));
      expect(navigateFromNotification).toHaveBeenCalledWith('fila');
      expect(abrirMudarMinhaVez).not.toHaveBeenCalled();
      expect(mockPass).not.toHaveBeenCalled();
      expect(mockAck).not.toHaveBeenCalled();
      expect(useQuedaBruscaStore.getState().queda).toBeNull();
    });

    it('passar a vez com erro: avisa, não diz que enviou e deixa tentar de novo', async () => {
      mockPass.mockRejectedValueOnce(new Error('rede')).mockResolvedValueOnce({ data: {} });
      const t = await nasOpcoes();
      fireEvent.press(t.getByTestId('more-option-passar'));
      await waitFor(() => expect(alerta).toHaveBeenCalledWith('Passar a vez', expect.any(String)));
      expect(alerta).not.toHaveBeenCalledWith('Pedido enviado', expect.anything());
      expect(useQuedaBruscaStore.getState()).toMatchObject({ opcoes: true, queda: { attendanceId: 'a1' } });
      fireEvent.press(t.getByTestId('more-option-passar'));
      await waitFor(() => expect(alerta).toHaveBeenCalledWith('Pedido enviado', expect.any(String)));
      expect(mockPass).toHaveBeenCalledTimes(2);
    });

    it('Preciso de mais tempo com erro: avisa e continua no popup, sem as opções', async () => {
      mockNeed.mockRejectedValue(new Error('rede'));
      const t = renderWithProviders(<ModalDeQuedaBrusca />);
      abrir(null);
      fireEvent.press(t.getByTestId('queda-brusca-mais-tempo'));
      await waitFor(() => expect(alerta).toHaveBeenCalledWith('Sua vez adiantou', expect.any(String)));
      expect(t.getByTestId('queda-brusca-popup')).toBeTruthy();
      expect(t.queryByTestId('more-option-trocar')).toBeNull();
    });
  });
});
