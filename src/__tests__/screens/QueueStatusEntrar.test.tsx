import { Alert } from 'react-native';
import { act, fireEvent, waitFor } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { QueueStatus } from '@screens/QueueStatus';
import { recusaAoEntrar } from '@domain/queue/entrarNaFila';
import { rescheduleErrorMessage } from '@domain/queue/types';

// cobertura-98 (08/10): entrar na fila — o servidor sem acordar, a loja fechada
// com o "Solicitar atendimento", a fila fechada do profissional e os outros erros.

const mockGoBack = jest.fn();
const mockLeave = jest.fn();
const mockUpdate = jest.fn();
const mockCreate = jest.fn();
const mockCutCreate = jest.fn();
const mockAdicionar = jest.fn();
const mockWait = jest.fn();
const mockJoin = jest.fn();
const mockHistorico = jest.fn();
// A fila do aparelho, como o store a guarda: a entrada a cria sem id.
let mockFila: Record<string, unknown> | null = null;
let mockParams: Record<string, unknown> = {};

// posthog-no-app (DEC-501): o que a tela manda medir; o envio tem teste próprio (medicao.test.ts).
const mockMedir = jest.fn();
const mockMedirRecusa = jest.fn();
jest.mock('@services/medicao', () => ({
  ...jest.requireActual('@services/medicao'),
  medir: (...a: unknown[]) => mockMedir(...a),
  medirRecusa: (...a: unknown[]) => mockMedirRecusa(...a),
}));
// A chave do codigo de inicio (DEC-375) vem do /features/me por react-query: aqui, desligada.
jest.mock('@hooks/useRecursos', () => ({ useRecurso: () => false }));
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn().mockResolvedValue('1'), setItemAsync: jest.fn() }));
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: mockGoBack }),
  useRoute: () => ({ params: mockParams }),
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('@hooks/ofertaDePush', () => ({ podeOferecerPush: () => Promise.resolve(false) }));
jest.mock('@hooks/useMostraPosicao', () => ({ useMostraPosicao: () => true }));
jest.mock('@hooks/useQueueCountdown', () => ({
  useQueueCountdown: () => ({
    remaining: null, semPrevisao: true, elapsedSeconds: 0, color: '#163300',
    isInQueue: false, isBeingAttended: false, isPaused: false, isFinished: false,
    refresh: jest.fn(), activeQueue: null,
  }),
}));
jest.mock('@hooks/useSwapOffers', () => ({
  useSwapOffers: () => ({ data: [] }),
  useMeusPedidosDeTroca: () => ({ data: [], refetch: jest.fn() }),
}));
jest.mock('@services/healthService', () => ({ waitForBackend: (...a: unknown[]) => mockWait(...a) }));
jest.mock('@services/attendanceService', () => ({
  attendanceService: { create: (...a: unknown[]) => mockCreate(...a), listClientHistory: (...a: unknown[]) => mockHistorico(...a) },
}));
jest.mock('@services/cutRequestService', () => ({
  cutRequestService: { create: (...a: unknown[]) => mockCutCreate(...a) },
}));
jest.mock('@stores/pedidoDeCorteStore', () => ({
  usePedidoDeCorteStore: { getState: () => ({ adicionar: (...a: unknown[]) => mockAdicionar(...a) }) },
}));
jest.mock('@stores/authStore', () => ({
  useAuthStore: (sel: (s: unknown) => unknown) => sel({ accessToken: 'tk', user: { id: 'u1' } }),
}));
jest.mock('@stores/ratedStore', () => ({ useRatedStore: (sel: (s: unknown) => unknown) => sel({ ids: [] }) }));
jest.mock('@stores/queueStore', () => {
  const estado = {
    leaveQueue: () => { mockFila = null; return mockLeave(); },
    updateQueue: (...a: unknown[]) => { mockFila = { ...mockFila, ...(a[0] as object) }; return mockUpdate(...a); },
  };
  const useQueueStore = (sel: (s: unknown) => unknown) => sel(estado);
  useQueueStore.getState = () => ({ ...estado, joinQueue: (...a: unknown[]) => { mockFila = a[0] as Record<string, unknown>; return mockJoin(...a); }, activeQueue: mockFila });
  return { useQueueStore };
});
jest.mock('@components/SwapOffersModal', () => ({ SwapOffersModal: () => null }));
jest.mock('@components/ChangeTurnModal', () => ({ ChangeTurnModal: () => null }));
jest.mock('@components/RescheduleModal', () => ({ RescheduleModal: () => null }));
jest.mock('@components/RatingModal', () => ({ RatingModal: () => null }));
jest.mock('@components/QueueDisclaimerModal', () => ({ QueueDisclaimerModal: () => null }));

jest.setTimeout(60000);

let alertSpy: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  mockFila = null;
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockParams = {
    professionalId: 'p1',
    professionalName: 'Carlos',
    establishmentId: 'e1',
    establishmentName: 'Barbearia',
    serviceItemIds: ['s1'],
  };
  mockWait.mockResolvedValue(true);
  mockCreate.mockResolvedValue({ data: { id: 'a9' } });
  mockCutCreate.mockResolvedValue({ data: { id: 'c1', status: 'PENDING', expiresAt: null } });
  mockAdicionar.mockResolvedValue(undefined);
});

const lojaFechada = { response: { status: 409, data: { code: 'ESTABLISHMENT_NOT_OPEN' } } };

describe('QueueStatus — entrar na fila', () => {
  it('entra: cria o atendimento e guarda o id', async () => {
    renderWithProviders(<QueueStatus />);
    await waitFor(() => expect(mockUpdate).toHaveBeenCalledWith({ attendanceId: 'a9' }));
    // testes-entrar-na-fila: o corpo inteiro, e a fila otimista que a tela mostra enquanto o servidor responde.
    expect(mockCreate.mock.calls).toEqual([[
      { professionalId: 'p1', establishmentId: 'e1', serviceItemIds: ['s1'], scheduledTime: expect.stringMatching(/^\d{4}-\d\d-\d\dT.*Z$/) },
      'tk',
    ]]);
    expect(mockJoin.mock.calls).toEqual([[expect.objectContaining({ professionalId: 'p1', establishmentName: 'Barbearia', status: 'SCHEDULED' })]]);
    expect(mockFila).toMatchObject({ attendanceId: 'a9' });
    expect(mockLeave).not.toHaveBeenCalled();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('mede a entrada só depois de o servidor criar: faixa de espera e cupom', async () => {
    mockParams.estimatedWaitMinutes = 45;
    mockParams.couponCampaignId = 'cp1';
    const { unmount } = renderWithProviders(<QueueStatus />);
    await waitFor(() => expect(mockMedir.mock.calls).toEqual([['entrou_na_fila', { espera: '30_a_60', cupom: 'sim' }]]));
    unmount();
    mockMedir.mockClear();
    delete mockParams.estimatedWaitMinutes;
    delete mockParams.couponCampaignId;
    renderWithProviders(<QueueStatus />);
    await waitFor(() => expect(mockMedir.mock.calls).toEqual([['entrou_na_fila', { espera: 'sem_previsao', cupom: 'nao' }]]));
    expect(mockMedirRecusa).not.toHaveBeenCalled();
  });

  // cupom-em-configuracoes: o cupom escolhido na selecao vai no corpo do atendimento.
  it('com cupom escolhido, manda o coupon_campaign_id; sem cupom, não manda', async () => {
    mockParams.couponCampaignId = 'cp1';
    const { unmount } = renderWithProviders(<QueueStatus />);
    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    expect(mockCreate.mock.calls[0][0]).toHaveProperty('coupon_campaign_id', 'cp1');
    unmount();
    mockCreate.mockClear();
    delete mockParams.couponCampaignId;
    renderWithProviders(<QueueStatus />);
    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    expect(mockCreate.mock.calls[0][0]).not.toHaveProperty('coupon_campaign_id');
  });

  it('cupom que não vale mais (422): avisa em uma frase e volta à escolha', async () => {
    mockParams.couponCampaignId = 'cp1';
    mockCreate.mockRejectedValue({ response: { status: 422, data: { code: 'COUPON_NOT_ACTIVE' } } });
    renderWithProviders(<QueueStatus />);
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Cupom', 'Este cupom não está valendo. Escolha outro ou siga sem cupom.'));
    expect(mockGoBack).toHaveBeenCalled();
    expect(mockMedirRecusa).toHaveBeenCalledWith({ response: { status: 422, data: { code: 'COUPON_NOT_ACTIVE' } } });
    expect(mockMedir).not.toHaveBeenCalled();
  });

  it('agendar manda o horário pedido', async () => {
    mockParams.targetTime = '2026-10-08T18:00:00.000Z';
    renderWithProviders(<QueueStatus />);
    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    expect(mockCreate.mock.calls[0][0]).toHaveProperty('targetTime', '2026-10-08T18:00:00.000Z');
    // Com horário pedido, o "agora" não vai junto: o servidor escolheria um dos dois.
    expect(mockCreate.mock.calls[0][0]).not.toHaveProperty('scheduledTime');
  });

  // fila-sem-atendimento (varredura 13): voltar durante o "Entrando na fila...".
  describe('saiu da tela no meio da entrada', () => {
    const adiado = <T,>() => {
      let resolver!: (v: T) => void;
      const promessa = new Promise<T>((r) => { resolver = r; });
      return { promessa, resolver };
    };

    it('antes de o servidor responder: não cria e a fila sai do aparelho', async () => {
      const espera = adiado<boolean>();
      mockWait.mockReturnValue(espera.promessa);
      const { unmount } = renderWithProviders(<QueueStatus />);
      await waitFor(() => expect(mockWait).toHaveBeenCalled());
      unmount();
      await act(async () => espera.resolver(false));
      expect(mockCreate).not.toHaveBeenCalled();
      expect(mockLeave).toHaveBeenCalledTimes(1);
      expect(mockFila).toBeNull();
    });

    it('com o atendimento criado: guarda o id', async () => {
      const criar = adiado<unknown>();
      mockCreate.mockReturnValue(criar.promessa);
      const { unmount } = renderWithProviders(<QueueStatus />);
      await waitFor(() => expect(mockCreate).toHaveBeenCalled());
      unmount();
      await act(async () => criar.resolver({ data: { id: 'a9' } }));
      expect(mockUpdate).toHaveBeenCalledWith({ attendanceId: 'a9' });
      expect(mockLeave).not.toHaveBeenCalled();
    });

    it('já em outra fila: a resposta atrasada não mexe nela', async () => {
      const criar = adiado<unknown>();
      mockCreate.mockReturnValue(criar.promessa);
      const { unmount } = renderWithProviders(<QueueStatus />);
      await waitFor(() => expect(mockCreate).toHaveBeenCalled());
      unmount();
      const outra = { attendanceId: 'b1', professionalId: 'p2' };
      mockFila = outra;
      await act(async () => criar.resolver({ data: { id: 'a9' } }));
      expect(mockUpdate).not.toHaveBeenCalled();
      expect(mockFila).toBe(outra);
    });
  });

  it('o servidor sem acordar: limpa a fila e diz para tentar de novo', async () => {
    mockWait.mockResolvedValue(false);
    const { findByText } = renderWithProviders(<QueueStatus />);
    expect(await findByText(/Não conseguimos conectar agora/)).toBeTruthy();
    expect(mockLeave).toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('a fila fechada do profissional avisa e volta no "Entendi"', async () => {
    mockCreate.mockRejectedValue({ response: { status: 409, data: { code: 'PROFESSIONAL_NOT_ACCEPTING_NEW' } } });
    renderWithProviders(<QueueStatus />);
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Fila fechada', recusaAoEntrar({ response: { data: { code: 'PROFESSIONAL_NOT_ACCEPTING_NEW' } } }).mensagem, [expect.objectContaining({ text: 'Entendi' })]));
    expect(mockFila).toBeNull();
    expect(mockGoBack).not.toHaveBeenCalled();
    const botoes = alertSpy.mock.calls[0][2] as { onPress: () => void }[];
    botoes[0].onPress();
    expect(mockGoBack).toHaveBeenCalled();
  });

  it('outro erro mostra a mensagem do servidor', async () => {
    mockCreate.mockRejectedValue({ response: { status: 500, data: { message: 'Falhou' } } });
    const { findByText, queryByText } = renderWithProviders(<QueueStatus />);
    expect(await findByText('Falhou')).toBeTruthy();
    // Nada foi criado: a fila sai do aparelho, a pessoa fica na tela, e não se oferece o pedido da loja fechada.
    expect(mockFila).toBeNull();
    expect(mockGoBack).not.toHaveBeenCalled();
    expect(queryByText('Solicitar atendimento')).toBeNull();
  });

  it('erro sem mensagem usa a do erro, ou a padrão', async () => {
    mockCreate.mockRejectedValue({});
    const semNada = renderWithProviders(<QueueStatus />);
    expect(await semNada.findByText('Erro ao entrar na fila')).toBeTruthy();
    semNada.unmount();
    // Texto técnico não vai à tela.
    mockCreate.mockRejectedValue(new TypeError("Cannot read property 'id' of undefined"));
    const tecnico = renderWithProviders(<QueueStatus />);
    expect(await tecnico.findByText('Erro ao entrar na fila')).toBeTruthy();
    expect(tecnico.queryByText(/Cannot read/)).toBeNull();
  });

  it('agendamento recusado explica pelo código', async () => {
    mockParams.targetTime = '2026-10-08T18:00:00.000Z';
    mockCreate.mockRejectedValue({ response: { status: 422, data: { code: 'X' } } });
    const { findByText, queryByText } = renderWithProviders(<QueueStatus />);
    expect(await findByText(rescheduleErrorMessage(422, 'X'))).toBeTruthy();
    expect(queryByText('Erro ao entrar na fila')).toBeNull();
    expect(mockFila).toBeNull();
  });

  // erro-ao-agendar-diz-reagendar: quem agenda pela primeira vez não pode ler "reagendar".
  it.each([
    ['sem rede', new Error('Network Error'), 'Sem conexão com o servidor. Confira a sua internet.'],
    ['com ele mesmo (422)', { response: { status: 422, data: { code: 'SELF_BOOKING_NOT_ALLOWED' } } }, 'Você não pode marcar um horário com você mesmo. Escolha outro profissional.'],
    ['sem explicação', { response: { status: 409, data: {} } }, 'Não foi possível agendar. Tente novamente.'],
    ['horário ocupado', { response: { status: 409, data: { code: 'AGENDA_SLOT_TAKEN' } } }, 'Este horário acabou de ser ocupado. Escolha outro.'],
    ['a fila já prevê', { response: { status: 422, data: { code: 'QUEUE_TARGET_NOT_FEASIBLE' } } }, 'A fila já prevê te atender nesse horário ou depois. Escolha um horário mais adiante.'],
    ['horário passado', { response: { status: 400, data: { code: 'INVALID_ARGUMENT' } } }, 'Horário inválido. Escolha um horário no futuro.'],
  ])('agendamento recusado, %s: diz o que aconteceu', async (_caso, erro, texto) => {
    mockParams.targetTime = '2026-10-08T18:00:00.000Z';
    mockCreate.mockRejectedValue(erro);
    const { findByText, queryByText } = renderWithProviders(<QueueStatus />);
    expect(await findByText(texto)).toBeTruthy();
    expect(queryByText(/reagendar/)).toBeNull();
  });

  it('"Voltar" na tela de erro limpa a fila e volta', async () => {
    mockCreate.mockRejectedValue({ response: { status: 500, data: { message: 'Falhou' } } });
    const { findByText } = renderWithProviders(<QueueStatus />);
    const voltar = await findByText('Voltar');
    mockLeave.mockClear();
    fireEvent.press(voltar);
    expect(mockLeave).toHaveBeenCalledTimes(1);
    expect(mockGoBack).toHaveBeenCalledTimes(1);
  });
});

describe('QueueStatus — loja fechada: Pedir corte', () => {
  it('oferece o pedido de corte, envia, guarda e volta', async () => {
    mockCreate.mockRejectedValue(lojaFechada);
    const { findByText } = renderWithProviders(<QueueStatus />);
    const botao = await findByText('Solicitar atendimento');
    await act(async () => {
      fireEvent.press(botao);
    });
    await waitFor(() => expect(mockCutCreate).toHaveBeenCalledWith(
      { professionalId: 'p1', establishmentId: 'e1', serviceItemIds: ['s1'] },
      'tk',
    ));
    await waitFor(() => expect(mockAdicionar.mock.calls).toEqual([[expect.objectContaining({ id: 'c1', professionalName: 'Carlos', establishmentName: 'Barbearia' })]]));
    expect(mockMedir.mock.calls).toEqual([['solicitou', { tipo: 'atendimento' }]]);
    // Guia de texto §4.6: título que diz o fato, quem responde e até quando, e "Ok".
    expect(alertSpy).toHaveBeenLastCalledWith(
      'Pedido enviado',
      expect.stringMatching(/^Carlos responde até \d{2}:\d{2}\.$/),
      [{ text: 'Ok' }],
    );
    expect(mockGoBack).toHaveBeenCalled();
  });

  it('sem os nomes na rota, o pedido vai com texto vazio', async () => {
    mockParams = { professionalId: 'p1', establishmentId: 'e1', serviceItemIds: ['s1'] };
    mockCreate.mockRejectedValue(lojaFechada);
    const { findByText } = renderWithProviders(<QueueStatus />);
    const botao = await findByText('Solicitar atendimento');
    await act(async () => {
      fireEvent.press(botao);
    });
    await waitFor(() => expect(mockAdicionar.mock.calls).toEqual([[expect.objectContaining({ professionalName: '', establishmentName: '' })]]));
    // O aviso não pode sair com "undefined" no lugar do nome.
    expect(JSON.stringify(alertSpy.mock.calls)).not.toContain('undefined');
  });

  it('o 409 antigo diz que a loja está aberta', async () => {
    mockCreate.mockRejectedValue(lojaFechada);
    mockCutCreate.mockRejectedValue({ response: { data: { code: 'CUT_REQUEST_NOT_ALLOWED' } } });
    const { findByText } = renderWithProviders(<QueueStatus />);
    const botao = await findByText('Solicitar atendimento');
    await act(async () => {
      fireEvent.press(botao);
    });
    await waitFor(() => expect(alertSpy).toHaveBeenLastCalledWith('Erro', 'A loja está aberta agora — tente entrar na fila normalmente.'));
    // O pedido não existe: nada é guardado, e a pessoa fica na tela.
    expect(mockAdicionar).not.toHaveBeenCalled();
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  it('outro erro mostra a mensagem do servidor, ou a padrão', async () => {
    mockCreate.mockRejectedValue(lojaFechada);
    mockCutCreate.mockRejectedValueOnce({ response: { data: { message: 'Limite' } } });
    const { findByText } = renderWithProviders(<QueueStatus />);
    const botao = await findByText('Solicitar atendimento');
    await act(async () => {
      fireEvent.press(botao);
    });
    await waitFor(() => expect(alertSpy).toHaveBeenLastCalledWith('Erro', 'Limite'));

    mockCutCreate.mockRejectedValueOnce(new Error('x'));
    const botao2 = await findByText('Solicitar atendimento');
    await act(async () => {
      fireEvent.press(botao2);
    });
    await waitFor(() => expect(alertSpy).toHaveBeenLastCalledWith('Erro', 'Erro ao enviar o pedido de atendimento'));
  });
});

describe('QueueStatus — o que sobra ao entrar (cobertura-98)', () => {
  const jaNaFila = { response: { status: 409, data: { code: 'CLIENT_ALREADY_IN_QUEUE' } } };

  async function noAvisoJaNaFila() {
    mockCreate.mockRejectedValue(jaNaFila);
    renderWithProviders(<QueueStatus />);
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Você já está na fila', expect.any(String), expect.any(Array)));
    return alertSpy.mock.calls[0][2] as { text: string; onPress: () => Promise<void> | void }[];
  }

  it('já na fila: "Voltar" volta', async () => {
    const [voltar] = await noAvisoJaNaFila();
    voltar.onPress();
    expect(mockGoBack).toHaveBeenCalled();
  });

  it('já na fila: "Ver minha fila" acha o atendimento no histórico e abre a fila', async () => {
    mockHistorico.mockResolvedValue({
      data: [{ id: 'a7', professionalId: 'p1', establishmentId: 'e1', status: 'SCHEDULED', scheduledTime: new Date().toISOString(), services: [] }],
    });
    const [, ver] = await noAvisoJaNaFila();
    await act(async () => {
      await ver.onPress();
    });
    expect(mockJoin).toHaveBeenCalledWith(expect.objectContaining({ attendanceId: 'a7' }));
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  it('já na fila: sem o atendimento no histórico (ou sem rede), volta', async () => {
    mockHistorico.mockResolvedValueOnce({ data: null }).mockRejectedValueOnce(new Error('rede'));
    const [, ver] = await noAvisoJaNaFila();
    await act(async () => {
      await ver.onPress();
    });
    await act(async () => {
      await ver.onPress();
    });
    expect(mockGoBack).toHaveBeenCalledTimes(2);
  });

  it('horário que caiu no intervalo: avisa o ajuste', async () => {
    mockCreate.mockResolvedValue({ data: { id: 'a9', placedAfterBreak: true, scheduledTime: null } });
    renderWithProviders(<QueueStatus />);
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Horário ajustado', expect.stringMatching(/logo depois dele/), undefined, { tipo: 'informacao' }));
    const { isCancelled } = mockWait.mock.calls[0][0] as { isCancelled: () => boolean };
    expect(isCancelled()).toBe(false);
  });
});

describe('QueueStatus — pagamento pendente (CLI-30)', () => {
  it('409 PAYMENT_PENDING: limpa a fila, mostra o aviso com o "Pagar" e volta', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { usePendenciaStore } = require('@stores/pendenciaStore');
    const itens = [{ attendance_id: 'a0', status: 'PENDING', amount: 45 }];
    mockCreate.mockRejectedValue({ response: { status: 409, data: { code: 'PAYMENT_PENDING', items: itens } } });
    renderWithProviders(<QueueStatus />);
    await waitFor(() => expect(usePendenciaStore.getState().aviso).toEqual(itens));
    expect(mockLeave).toHaveBeenCalled();
    expect(mockGoBack).toHaveBeenCalled();
    usePendenciaStore.getState().fechar();
  });
});

// cpf-do-cliente (DEC-522): o app ainda nao sabia que o CPF era exigido; quem decide e o servidor.
describe('QueueStatus — falta o CPF', () => {
  it('409 CPF_REQUIRED: limpa a fila, avisa, acende a bolinha e volta', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { useCpfStore } = require('@stores/cpfStore');
    mockCreate.mockRejectedValue({ response: { status: 409, data: { code: 'CPF_REQUIRED' } } });
    renderWithProviders(<QueueStatus />);
    await waitFor(() => expect(mockGoBack).toHaveBeenCalledTimes(1));
    expect(mockLeave).toHaveBeenCalled();
    expect(alertSpy.mock.calls.map((c: unknown[]) => c[0])).toEqual(['Informe o seu CPF']);
    expect(useCpfStore.getState().situacao).toEqual({ required: true, informed: false });
    useCpfStore.getState().definir(null);
  });
});

// testes-de-dinheiro (varredura de QA): este ramo nao era percorrido por teste nenhum.
describe('QueueStatus — limite de multas (DEC-83)', () => {
  it('409 PENALTY_LIMIT_REACHED: limpa a fila, avisa o valor, volta, e o "Pagar multa" abre a multa', async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { useMultaStore } = require('@stores/multaStore');
    useMultaStore.getState().fechar();
    mockCreate.mockRejectedValue({ response: { status: 409, data: { code: 'PENALTY_LIMIT_REACHED', limit: 2, total: '8.00' } } });
    renderWithProviders(<QueueStatus />);
    await waitFor(() => expect(mockGoBack).toHaveBeenCalledTimes(1));
    expect(mockLeave).toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledTimes(1);
    const [titulo, mensagem, botoes] = alertSpy.mock.calls[0];
    expect(titulo).toBe('Multas pendentes');
    expect(mensagem).toBe('Você tem 2 multas pendentes (R$ 8,00). Pague para marcar um atendimento.');
    expect(useMultaStore.getState().aberta).toBe(false);
    act(() => (botoes as { text: string; onPress?: () => void }[]).find((b) => b.text === 'Pagar multa')!.onPress!());
    expect(useMultaStore.getState().aberta).toBe(true);
    useMultaStore.getState().fechar();
  });
});

describe('QueueStatus — tela de erro (cobertura-98)', () => {
  it('o voltar do cabeçalho volta', async () => {
    mockCreate.mockRejectedValue({ response: { status: 500, data: { message: 'Falhou' } } });
    const { findByText, getByTestId } = renderWithProviders(<QueueStatus />);
    await findByText('Falhou');
    fireEvent.press(getByTestId('back-button'));
    expect(mockGoBack).toHaveBeenCalled();
  });
});

