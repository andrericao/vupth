/**
 * A hora e a da loja, e sem o fuso vale Sao Paulo (DEC-519): estes casos sao com o celular la. O CI roda em UTC.
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Sao_Paulo"}
 */
import { fireEvent, waitFor } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { SwapOffersModal } from '@components/SwapOffersModal';
import { swapOfferService } from '@services/swapOfferService';
import { queueService } from '@services/queueService';
import { useAuthStore } from '@stores/authStore';
import { useConviteDeTrocaStore } from '@stores/conviteDeTrocaStore';

// Andre, 26/09: o pedido de troca mostra o lugar e o horário de quem pediu.

jest.mock('expo-secure-store');
jest.mock('@services/swapOfferService', () => ({
  swapOfferService: { listAcceptable: jest.fn(), listMine: jest.fn(), accept: jest.fn(), cancel: jest.fn() },
}));
jest.mock('@services/queueService', () => ({ queueService: { getQueue: jest.fn() } }));

const oferta = { id: 'of1', status: 'OPEN', direction: 'LATER', requesterAttendanceId: 'b', requesterClientId: null,
  professionalId: 'p1', establishmentId: 'e1', serviceItemIds: [], resultingAttendanceId: null, createdAt: '', respondedAt: null };

// Primeira montagem do Gluestack é pesada sob carga (ver ServiceSelection.test).
jest.setTimeout(90000);

describe('SwapOffersModal — o lugar e o horário da troca', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ accessToken: 'tk' });
    (swapOfferService.listAcceptable as jest.Mock).mockResolvedValue({ data: [oferta] });
    (swapOfferService.listMine as jest.Mock).mockResolvedValue({ data: [] });
  });

  // bolinha-nos-pedidos-de-troca (André, 08/11): abrir a lista apaga a bolinha.
  it('ao abrir, os convites fechados viram vistos', async () => {
    (queueService.getQueue as jest.Mock).mockRejectedValue(new Error('x'));
    useConviteDeTrocaStore.setState({ naoVistas: ['of1'] });
    renderWithProviders(
      <SwapOffersModal visible professionalId="p1" establishmentId="e1" onClose={jest.fn()} onChanged={jest.fn()} />,
    );
    await waitFor(() => expect(useConviteDeTrocaStore.getState().naoVistas).toEqual([]));
  });

  // pedido-de-troca-mostra-horario (André, 08/11; Backend 9f873af): o horário vem em cada pedido.
  it('sem a loja, o horário do Backend aparece no pedido e no meu pedido', async () => {
    (queueService.getQueue as jest.Mock).mockRejectedValue(new Error('x'));
    (swapOfferService.listAcceptable as jest.Mock).mockResolvedValue({ data: [{ ...oferta, offeredTime: '2026-11-08T14:30:00-03:00' }] });
    (swapOfferService.listMine as jest.Mock).mockResolvedValue({
      data: [{ ...oferta, id: 'meu1', direction: 'EARLIER', offeredTime: '2026-11-08T15:10:00-03:00' }],
    });
    const { findByTestId } = renderWithProviders(
      <SwapOffersModal visible professionalId="p1" establishmentId="e1" onClose={jest.fn()} onChanged={jest.fn()} />,
    );
    const linha = await findByTestId('vaga-of1', {}, { timeout: 15000 });
    expect(linha.props.children).toMatch(/^Você passa a ser atendido por volta de \d{2}:\d{2}$/);
    const meu = await findByTestId('meu-horario-meu1');
    expect(meu.props.children).toMatch(/^Quem aceitar fica com o horário de \d{2}:\d{2}$/);
  });

  it('com a loja, cada oferta diz o lugar e o horário da vaga', async () => {
    (queueService.getQueue as jest.Mock).mockResolvedValue({
      data: { totalRemainingMinutes: 30, attendancesInQueue: [
        { id: 'a', status: 'SCHEDULED', estimatedMinutes: 20 },
        { id: 'b', status: 'SCHEDULED', estimatedMinutes: 10 },
      ] },
    });
    const { findByTestId } = renderWithProviders(
      <SwapOffersModal visible professionalId="p1" establishmentId="e1" onClose={jest.fn()} onChanged={jest.fn()} />,
    );
    const linha = await findByTestId('vaga-of1', {}, { timeout: 15000 });
    const texto = [].concat(linha.props.children).join('');
    expect(texto).toMatch(/Você vai para o 2º lugar, por volta de /);
    expect(texto).toMatch(/\d{2}:\d{2}$/);
    expect(queueService.getQueue).toHaveBeenCalledWith('p1', 'e1', 'tk');
  });

  it('sem a loja (ou a fila falhando), a oferta aparece como antes, sem horário', async () => {
    (queueService.getQueue as jest.Mock).mockRejectedValue(new Error('x'));
    const { findByText, queryByTestId } = renderWithProviders(
      <SwapOffersModal visible professionalId="p1" establishmentId="e1" onClose={jest.fn()} onChanged={jest.fn()} />,
    );
    expect(await findByText(/Aceitar troca/, {}, { timeout: 15000 })).toBeTruthy();
    await waitFor(() => expect(queryByTestId('vaga-of1')).toBeNull());
  });
});

// pedido-de-troca-nao-aparece-ao-outro-cliente (André, 08/11): a falha da busca não vira "Nenhuma oferta".
describe('SwapOffersModal — a busca falhou', () => {
  it('diz que não carregou, oferece tentar de novo e não mostra a lista vazia', async () => {
    useAuthStore.setState({ accessToken: 'tk' });
    (swapOfferService.listAcceptable as jest.Mock).mockRejectedValueOnce(new Error('rede'));
    (swapOfferService.listMine as jest.Mock).mockResolvedValue({ data: [] });
    (queueService.getQueue as jest.Mock).mockRejectedValue(new Error('x'));
    const t = renderWithProviders(
      <SwapOffersModal visible professionalId="p1" establishmentId="e1" onClose={jest.fn()} onChanged={jest.fn()} />,
    );
    await waitFor(() => expect(t.getByTestId('trocas-falhou')).toBeTruthy());
    expect(t.queryByText(/Nenhuma oferta de troca/)).toBeNull();
    (swapOfferService.listAcceptable as jest.Mock).mockResolvedValue({ data: [] });
    fireEvent.press(t.getByTestId('trocas-tentar-de-novo'));
    await waitFor(() => expect(t.getByText(/Nenhuma oferta de troca/)).toBeTruthy());
    expect(t.queryByTestId('trocas-falhou')).toBeNull();
  });
});
