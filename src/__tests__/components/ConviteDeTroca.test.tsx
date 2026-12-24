/**
 * A hora e a da loja, e sem o fuso vale Sao Paulo (DEC-519): estes casos sao com o celular la. O CI roda em UTC.
 * @jest-environment ./src/__tests__/utils/ambienteComFuso.js
 * @jest-environment-options {"tz": "America/Sao_Paulo"}
 */
import { Alert } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';

import { ConviteDeTroca } from '@components/ConviteDeTroca';
import { swapOfferService, SwapOfferResponse } from '@services/swapOfferService';
import { useConviteDeTrocaStore } from '@stores/conviteDeTrocaStore';
import { useAuthStore } from '@stores/authStore';
import { desenhoDaTroca, ofertasNovas, textoDoConvite } from '@domain/queue/conviteDeTroca';
import { useQueueStore } from '@stores/queueStore';

// D16 (Andre, 24/09) e o teste de 25/09: "pedi pra mudar minha vez, mas logado
// com outro cliente não consigo encontrar a solicitação".

jest.mock('expo-secure-store');
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@services/swapOfferService', () => ({
  swapOfferService: { accept: jest.fn(), refuse: jest.fn(), markSeen: jest.fn(() => Promise.resolve()) },
}));

const mockAccept = swapOfferService.accept as jest.Mock;
const mockRefuse = swapOfferService.refuse as jest.Mock;
const mockSeen = swapOfferService.markSeen as jest.Mock;

const oferta = (over: Partial<SwapOfferResponse> = {}): SwapOfferResponse => ({
  id: 'of1', status: 'OPEN', direction: 'LATER', requesterClientId: null, requesterAttendanceId: 'x',
  professionalId: 'p1', establishmentId: 'e1', serviceItemIds: [], resultingAttendanceId: null,
  createdAt: '', respondedAt: null, ...over,
});

describe('o convite de troca (D16)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    useAuthStore.setState({ accessToken: 'tk' });
    useConviteDeTrocaStore.setState({ atual: null, jaMostradas: [] });
  });
  afterEach(() => jest.useRealTimers());

  // pedido-unico-de-troca (DEC-294): é uma pergunta; não some sozinha.
  it('aparece com Aceitar e Recusar, não some sozinha e avisa o servidor que foi vista', () => {
    act(() => useConviteDeTrocaStore.getState().mostrar(oferta()));
    const { getByTestId } = render(<ConviteDeTroca />);
    expect(getByTestId('convite-aceitar')).toBeTruthy();
    expect(getByTestId('convite-recusar')).toBeTruthy();
    act(() => jest.advanceTimersByTime(60000));
    expect(getByTestId('convite-de-troca')).toBeTruthy();
    expect(mockSeen).toHaveBeenCalledWith('of1', 'tk');
  });

  // DEC-294 (5): o desenho da troca, o horário de hoje e o horário com a troca.
  it('com o horário do Backend e a previsão da fila, mostra hoje → com a troca; sem o horário, nada', () => {
    useQueueStore.setState({ activeQueue: { estimatedMinutes: 40 } as never });
    act(() => useConviteDeTrocaStore.getState().mostrar({ ...oferta(), offeredTime: '2026-11-08T14:30:00-03:00' }));
    const { getByTestId, unmount } = render(<ConviteDeTroca />);
    expect(getByTestId('convite-horario').props.children).toMatch(/^\d{2}:\d{2}$/);
    expect(getByTestId('convite-hoje').props.children).toMatch(/^\d{2}:\d{2}$/);
    unmount();
    act(() => useConviteDeTrocaStore.setState({ atual: null, jaMostradas: [] }));
    act(() => useConviteDeTrocaStore.getState().mostrar(oferta()));
    const segundo = render(<ConviteDeTroca />);
    expect(segundo.queryByTestId('convite-desenho')).toBeNull();
    segundo.unmount();
    useQueueStore.setState({ activeQueue: null });
  });

  it('sem a previsão da fila, só o horário com a troca', () => {
    useQueueStore.setState({ activeQueue: null });
    act(() => useConviteDeTrocaStore.getState().mostrar({ ...oferta(), offeredTime: '2026-11-08T14:30:00-03:00' }));
    const { getByTestId, queryByTestId } = render(<ConviteDeTroca />);
    expect(getByTestId('convite-horario')).toBeTruthy();
    expect(queryByTestId('convite-hoje')).toBeNull();
  });

  it('Recusar chama o servidor, fecha e tira o pedido das listas', async () => {
    mockRefuse.mockResolvedValue({});
    act(() => useConviteDeTrocaStore.getState().mostrar(oferta()));
    const { getByTestId, queryByTestId } = render(<ConviteDeTroca />);
    await act(async () => {
      fireEvent.press(getByTestId('convite-recusar'));
    });
    expect(mockRefuse).toHaveBeenCalledWith('of1', 'tk');
    expect(queryByTestId('convite-de-troca')).toBeNull();
    expect(useConviteDeTrocaStore.getState().encerrados).toContain('of1');
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('Recusar um pedido já encerrado avisa; outra falha só tira o pedido', async () => {
    mockRefuse.mockRejectedValueOnce({ response: { status: 409, data: { code: 'SWAP_UNAVAILABLE' } } });
    act(() => useConviteDeTrocaStore.getState().mostrar(oferta()));
    const { getByTestId, rerender, queryByTestId } = render(<ConviteDeTroca />);
    await act(async () => {
      fireEvent.press(getByTestId('convite-recusar'));
    });
    expect(Alert.alert).toHaveBeenCalledWith('Pedido de troca', 'Este pedido não está mais disponível.');

    (Alert.alert as jest.Mock).mockClear();
    mockRefuse.mockRejectedValueOnce(new Error('rede'));
    act(() => useConviteDeTrocaStore.getState().mostrar(oferta({ id: 'of2' })));
    rerender(<ConviteDeTroca />);
    await act(async () => {
      fireEvent.press(getByTestId('convite-recusar'));
    });
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(queryByTestId('convite-de-troca')).toBeNull();
    expect(useConviteDeTrocaStore.getState().encerrados).toContain('of2');
  });

  it('sem sessão, Recusar não chama o servidor', () => {
    useAuthStore.setState({ accessToken: null });
    act(() => useConviteDeTrocaStore.getState().mostrar(oferta()));
    const { getByTestId } = render(<ConviteDeTroca />);
    fireEvent.press(getByTestId('convite-recusar'));
    expect(mockRefuse).not.toHaveBeenCalled();
    expect(mockSeen).not.toHaveBeenCalled();
  });

  it('o X e o toque fora fecham', () => {
    act(() => useConviteDeTrocaStore.getState().mostrar(oferta()));
    const { getByTestId, queryByTestId, rerender } = render(<ConviteDeTroca />);
    fireEvent.press(getByTestId('convite-fechar'));
    expect(queryByTestId('convite-de-troca')).toBeNull();

    act(() => useConviteDeTrocaStore.getState().mostrar(oferta({ id: 'of2' })));
    rerender(<ConviteDeTroca />);
    fireEvent.press(getByTestId('convite-fundo'));
    expect(queryByTestId('convite-de-troca')).toBeNull();
  });

  it('Aceitar troca de lugar e avisa', async () => {
    mockAccept.mockResolvedValue({});
    act(() => useConviteDeTrocaStore.getState().mostrar(oferta()));
    const { getByTestId } = render(<ConviteDeTroca />);
    await act(async () => {
      fireEvent.press(getByTestId('convite-aceitar'));
    });
    expect(mockAccept).toHaveBeenCalledWith('of1', 'tk');
    expect(Alert.alert).toHaveBeenCalledWith('Troca feita', expect.any(String));
  });

  // DEC-294 (6): quem ganha o lugar mais cedo, a menos de 1 hora, lê a hora de estar na loja.
  it('Aceitar com o aviso de chegada do Backend mostra a hora de estar na loja', async () => {
    mockAccept.mockResolvedValue({ data: { arrivalNoticeMinutes: 7 } });
    act(() => useConviteDeTrocaStore.getState().mostrar(oferta({ offeredTime: '2026-12-02T14:30:00Z' })));
    const { getByTestId } = render(<ConviteDeTroca />);
    await act(async () => {
      fireEvent.press(getByTestId('convite-aceitar'));
    });
    expect(Alert.alert).toHaveBeenCalledWith('Troca feita', expect.stringMatching(/Esteja na loja em 7 minutos\.$/));
  });

  it('a mesma oferta não vira popup duas vezes na sessão', () => {
    const store = useConviteDeTrocaStore.getState();
    act(() => store.mostrar(oferta()));
    act(() => useConviteDeTrocaStore.getState().fechar());
    expect(ofertasNovas([oferta()], useConviteDeTrocaStore.getState().jaMostradas)).toEqual([]);
  });
});

describe('o desenho da troca', () => {
  it('hoje vem da previsão; com a troca, do offeredTime; o que falta fica nulo', () => {
    const agora = new Date('2026-11-08T13:00:00-03:00').getTime();
    const d = desenhoDaTroca(30, '2026-11-08T14:30:00-03:00', agora);
    expect(d.hoje).toMatch(/^\d{2}:\d{2}$/);
    expect(d.comATroca).toMatch(/^\d{2}:\d{2}$/);
    expect(desenhoDaTroca(null, 'lixo', agora)).toEqual({ hoje: null, comATroca: null, noCelular: null });
    expect(desenhoDaTroca(-1, null, agora)).toEqual({ hoje: null, comATroca: null, noCelular: null });
    expect(d.noCelular).toBeNull();
    // Loja em outro fuso (DEC-519).
    expect(desenhoDaTroca(30, '2026-11-08T14:30:00-03:00', agora, 'America/Manaus')).toEqual({
      hoje: '12:30',
      comATroca: '13:30',
      noCelular: 'Horário da loja. No seu celular: 13:30 → 14:30.',
    });
  });
});

describe('o texto do convite', () => {
  it('diz o que acontece com quem aceita — e não quem pediu', () => {
    expect(textoDoConvite('LATER').mensagem).toMatch(/você passa à frente/);
    expect(textoDoConvite('EARLIER').mensagem).toMatch(/você fica com a vez dela/);
  });
});

describe('o convite de troca — aceitando (cobertura-98)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    useAuthStore.setState({ accessToken: 'tk' });
    useConviteDeTrocaStore.setState({ atual: null, jaMostradas: [] });
  });
  afterEach(() => jest.useRealTimers());

  it('aceitando: o segundo toque não repete, Recusar espera, e a recusa do servidor avisa', async () => {
    let recusar: (e: unknown) => void = () => {};
    mockAccept.mockImplementationOnce(() => new Promise((_res, rej) => (recusar = rej)));
    act(() => useConviteDeTrocaStore.getState().mostrar(oferta()));
    const { getByTestId, getByText, queryByTestId } = render(<ConviteDeTroca />);

    fireEvent.press(getByTestId('convite-de-troca'));
    expect(getByTestId('convite-de-troca')).toBeTruthy();

    await act(async () => {
      fireEvent.press(getByTestId('convite-aceitar'));
    });
    expect(getByText('Aceitando...')).toBeTruthy();
    fireEvent.press(getByTestId('convite-aceitar'));
    fireEvent.press(getByTestId('convite-recusar'));
    expect(mockAccept).toHaveBeenCalledTimes(1);
    expect(mockRefuse).not.toHaveBeenCalled();

    await act(async () => {
      recusar({ response: { data: { code: 'OFFER_NOT_OPEN' } } });
    });
    expect(queryByTestId('convite-de-troca')).toBeNull();
    expect(Alert.alert).toHaveBeenCalledWith('Não foi possível aceitar', expect.any(String));
  });

  it('sem sessão, Aceitar não chama o servidor', () => {
    useAuthStore.setState({ accessToken: null });
    act(() => useConviteDeTrocaStore.getState().mostrar(oferta()));
    const { getByTestId } = render(<ConviteDeTroca />);
    fireEvent.press(getByTestId('convite-aceitar'));
    expect(mockAccept).not.toHaveBeenCalled();
  });
});

