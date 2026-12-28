import { usePendenciaStore } from '@stores/pendenciaStore';
import { esquecerMostrados } from '@domain/avisoJaMostrado';
import { renderHook, waitFor, act } from '@testing-library/react-native';
import { Alert, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

import { esquecerRecusas } from '@domain/queue/recusaDoPedido';
import { usePushRegistration } from '@hooks/usePushRegistration';
import { useAuthStore } from '@stores/authStore';
import { useFirstRunStore } from '@stores/firstRunStore';
import { useModoSeguroStore } from '@stores/modoSeguroStore';
import { usePushDiagnosticsStore } from '@stores/pushDiagnosticsStore';
import { PUSH_PERGUNTADO_KEY } from '@hooks/ofertaDePush';
import { esquecerTrocaFeita } from '@domain/queue/trocaFeita';
import { useConviteDeTrocaStore } from '@stores/conviteDeTrocaStore';
import { useVagaStore } from '@stores/vagaStore';
import { useQuedaBruscaStore } from '@stores/quedaBruscaStore';
const mockMostrarVaga = jest.fn();
const mockMostrarCruzamento = jest.fn();
jest.mock('@utils/mostrarCruzamento', () => ({ mostrarCruzamento: (...a: unknown[]) => mockMostrarCruzamento(...a) }));
jest.mock('@utils/mostrarVaga', () => ({ mostrarVaga: (...a: unknown[]) => mockMostrarVaga(...a) }));

// cobertura-98 (08/10): o registro do push (POST /devices), os canais, o aviso
// com o app aberto e o toque na notificacao.

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  setNotificationCategoryAsync: jest.fn(),
  deleteNotificationCategoryAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  addNotificationReceivedListener: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(),
  getLastNotificationResponseAsync: jest.fn(),
  dismissNotificationAsync: jest.fn(),
  AndroidImportance: { HIGH: 4 },
}));
const n = jest.requireMock('expo-notifications') as Record<string, jest.Mock>;
jest.mock('expo-device', () => ({ isDevice: true }));
jest.mock('expo-constants', () => ({ expoConfig: { extra: { eas: { projectId: 'proj' } } } }));
jest.mock('expo-secure-store');

const mockRegisterDevice = jest.fn();
jest.mock('@services/pushService', () => ({
  pushService: { registerDevice: (...a: unknown[]) => mockRegisterDevice(...a) },
}));
const mockOferecer = jest.fn();
jest.mock('@utils/vezAdiantada', () => ({ oferecerVezAdiantada: (...a: unknown[]) => mockOferecer(...a) }));
const mockPerguntarSemCodigo = jest.fn();
jest.mock('@utils/inicioSemCodigo', () => ({ perguntarInicioSemCodigo: (...a: unknown[]) => mockPerguntarSemCodigo(...a) }));
const mockResponder = jest.fn();
jest.mock('@utils/trocaPeloPush', () => ({
  responderPeloPush: (...a: unknown[]) => mockResponder(...a),
}));
const mockNavigate = jest.fn();
const mockAbrirAvaliacao = jest.fn();
const mockAbrirLoja = jest.fn();
jest.mock('@routes/navigationRef', () => ({
  navigateFromNotification: (...a: unknown[]) => mockNavigate(...a),
  abrirAvaliacao: (...a: unknown[]) => mockAbrirAvaliacao(...a),
  abrirLoja: (...a: unknown[]) => mockAbrirLoja(...a),
}));

// O handler do push em primeiro plano e registrado no import do modulo.
const handlerDoModulo = n.setNotificationHandler.mock.calls[0]?.[0] as { handleNotification: () => Promise<object> };
const getItem = SecureStore.getItemAsync as jest.Mock;
const setItem = SecureStore.setItemAsync as jest.Mock;

let recebido: ((notif: unknown) => void) | undefined;
let tocou: ((resp: unknown) => void) | undefined;
const removerRecebido = jest.fn();
const removerToque = jest.fn();

function resposta(id: string, action = 'expo.modules.notifications.actions.DEFAULT', data: object = { type: 'ATTENDANCE_STARTED' }) {
  return { actionIdentifier: action, notification: { request: { identifier: id, content: { data } } } };
}

beforeEach(() => {
  jest.clearAllMocks();
  esquecerMostrados();
  // log-de-falha-na-abertura: o push espera o aparelho dizer se a abertura e segura; aqui ja disse que nao.
  useModoSeguroStore.setState({ lido: true, seguro: false, quedas: 0 });
  recebido = undefined;
  tocou = undefined;
  n.setNotificationChannelAsync.mockResolvedValue(undefined);
  n.setNotificationCategoryAsync.mockResolvedValue(undefined);
  n.deleteNotificationCategoryAsync.mockResolvedValue(undefined);
  n.getPermissionsAsync.mockResolvedValue({ status: 'granted' });
  n.requestPermissionsAsync.mockResolvedValue({ status: 'granted' });
  n.getExpoPushTokenAsync.mockResolvedValue({ data: 'ExponentPushToken[x]' });
  n.addNotificationReceivedListener.mockImplementation((fn) => {
    recebido = fn;
    return { remove: removerRecebido };
  });
  n.addNotificationResponseReceivedListener.mockImplementation((fn) => {
    tocou = fn;
    return { remove: removerToque };
  });
  n.getLastNotificationResponseAsync.mockResolvedValue(null);
  n.dismissNotificationAsync.mockResolvedValue(undefined);
  getItem.mockResolvedValue(null);
  setItem.mockResolvedValue(undefined);
  mockRegisterDevice.mockResolvedValue(undefined);
  useFirstRunStore.setState({ pushAsked: true, pushOferta: false, restored: true });
  useAuthStore.setState({ isAuthenticated: true, accessToken: 'tok' } as never);
});

describe('usePushRegistration — registro', () => {
  it('com a permissão dada, pega o token, registra o aparelho e guarda o token', async () => {
    renderHook(() => usePushRegistration());
    await waitFor(() => expect(setItem).toHaveBeenCalledWith('vupth_push_token', 'ExponentPushToken[x]'));
    expect(mockRegisterDevice).toHaveBeenCalledWith('ExponentPushToken[x]', expect.any(String), 'tok');
    expect(usePushDiagnosticsStore.getState().envio).toBe('ok');
  });

  it('sem login, não tenta', async () => {
    useAuthStore.setState({ isAuthenticated: false, accessToken: null } as never);
    renderHook(() => usePushRegistration());
    await act(async () => {});
    expect(n.getExpoPushTokenAsync).not.toHaveBeenCalled();
  });

  it('antes da tela 10, não abre a caixa do sistema (ligar-push-permission)', async () => {
    useFirstRunStore.setState({ pushAsked: false });
    n.getPermissionsAsync.mockResolvedValue({ status: 'undetermined', canAskAgain: true });
    renderHook(() => usePushRegistration());
    await waitFor(() => expect(usePushDiagnosticsStore.getState().motivo).toBe('sem-permissao'));
    expect(n.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('depois do "Avisar", abre a caixa e marca como perguntado', async () => {
    n.getPermissionsAsync.mockResolvedValue({ status: 'undetermined', canAskAgain: true });
    renderHook(() => usePushRegistration());
    await waitFor(() => expect(n.requestPermissionsAsync).toHaveBeenCalled());
    expect(setItem).toHaveBeenCalledWith(PUSH_PERGUNTADO_KEY, '1');
  });

  it('o backend recusando (4xx) fica no painel como falha', async () => {
    mockRegisterDevice.mockRejectedValue(Object.assign(new Error('400'), { response: { status: 400 } }));
    renderHook(() => usePushRegistration());
    await waitFor(() => expect(usePushDiagnosticsStore.getState().envio).toBe('falhou'));
    expect(setItem).not.toHaveBeenCalledWith('vupth_push_token', expect.anything());
  });

  it('rede caindo: tenta de novo e o painel mostra a tentativa', async () => {
    jest.useFakeTimers();
    try {
      mockRegisterDevice.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce(undefined);
      renderHook(() => usePushRegistration());
      await waitFor(() => expect(usePushDiagnosticsStore.getState().envio).toBe('tentando'));
      await act(async () => {
        jest.advanceTimersByTime(3_000);
      });
      await waitFor(() => expect(usePushDiagnosticsStore.getState().envio).toBe('ok'));
    } finally {
      jest.useRealTimers();
    }
  });

  it('sair durante a espera cancela a tentativa seguinte', async () => {
    mockRegisterDevice.mockRejectedValue(new Error('Network Error'));
    const { unmount } = renderHook(() => usePushRegistration());
    await waitFor(() => expect(usePushDiagnosticsStore.getState().envio).toBe('tentando'));
    unmount();
    await act(async () => {});
    expect(mockRegisterDevice).toHaveBeenCalledTimes(1);
  });

  it('o logout libera um novo registro', async () => {
    const { rerender } = renderHook(() => usePushRegistration());
    await waitFor(() => expect(mockRegisterDevice).toHaveBeenCalledTimes(1));
    act(() => useAuthStore.setState({ isAuthenticated: false, accessToken: null } as never));
    rerender({});
    act(() => useAuthStore.setState({ isAuthenticated: true, accessToken: 'tok2' } as never));
    rerender({});
    await waitFor(() => expect(mockRegisterDevice).toHaveBeenCalledTimes(2));
  });
});

describe('usePushRegistration — canais e categoria', () => {
  it('no Android cria o canal default e o "alertas", os dois HIGH', async () => {
    const antes = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    try {
      renderHook(() => usePushRegistration());
      await act(async () => {});
      expect(n.setNotificationChannelAsync).toHaveBeenCalledWith('default', expect.objectContaining({ importance: 4 }));
      expect(n.setNotificationChannelAsync).toHaveBeenCalledWith('alertas', expect.objectContaining({ importance: 4 }));
    } finally {
      Object.defineProperty(Platform, 'OS', { value: antes, configurable: true });
    }
  });

  it('binário sem o módulo nativo: canal e categoria não derrubam o app', async () => {
    const antes = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    n.setNotificationChannelAsync.mockImplementation(() => {
      throw new Error('sem módulo');
    });
    n.setNotificationCategoryAsync.mockImplementation(() => {
      throw new Error('sem módulo');
    });
    n.addNotificationReceivedListener.mockImplementation(() => {
      throw new Error('sem módulo');
    });
    n.addNotificationResponseReceivedListener.mockImplementation(() => {
      throw new Error('sem módulo');
    });
    try {
      expect(() => renderHook(() => usePushRegistration())).not.toThrow();
    } finally {
      Object.defineProperty(Platform, 'OS', { value: antes, configurable: true });
    }
  });

  // botoes-na-notificacao (DEC-321): botão só onde a notificação pede resposta.
  it('saem o OK da ciência e os botões que só abriam uma tela (apagados do app instalado)', async () => {
    renderHook(() => usePushRegistration());
    for (const c of ['CIENCIA', 'VER_FILA', 'VER_ATENDIMENTO', 'AVALIAR']) {
      expect(n.deleteNotificationCategoryAsync).toHaveBeenCalledWith(c);
      expect(n.setNotificationCategoryAsync).not.toHaveBeenCalledWith(c, expect.anything());
    }
    expect(n.setNotificationCategoryAsync).toHaveBeenCalledWith('PAGAR', [
      { identifier: 'PAGAR', buttonTitle: 'Pagar', options: { opensAppToForeground: true } },
    ]);
    // DEC-322: a vaga aberta ganha o Quero, que abre o app.
    expect(n.setNotificationCategoryAsync).toHaveBeenCalledWith('VAGA', [
      { identifier: 'QUERO', buttonTitle: 'Quero', options: { opensAppToForeground: true } },
    ]);
  });

  it('apagar uma categoria que falha não derruba o app', async () => {
    n.deleteNotificationCategoryAsync.mockRejectedValue(new Error('x'));
    expect(() => renderHook(() => usePushRegistration())).not.toThrow();
  });

  it('o push de concluído (corpo ou "Avaliar") abre a avaliação do atendimento', () => {
    renderHook(() => usePushRegistration());
    tocou?.(resposta('n8', 'AVALIAR', { type: 'ATTENDANCE_FINISHED', attendanceId: 'a1' }));
    tocou?.(resposta('n9', undefined, { type: 'ATTENDANCE_FINISHED', attendanceId: 'a2' }));
    expect(mockAbrirAvaliacao).toHaveBeenNthCalledWith(1, 'a1');
    expect(mockAbrirAvaliacao).toHaveBeenNthCalledWith(2, 'a2');
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});

describe('usePushRegistration — com o app aberto', () => {
  it('o push vira aviso com OK', () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    renderHook(() => usePushRegistration());
    recebido?.({ request: { content: { title: 'Sua vez', body: 'Faltam 2', data: {} } } });
    expect(alerta).toHaveBeenCalledWith('Sua vez', 'Faltam 2', [{ text: 'OK' }]);
  });

  // troca-um-modal-so (André, 08/11): a troca aceita vira um aviso só, com o texto do app.
  it('troca aceita: "Troca feita" com acento, e o segundo aviso logo depois não repete', () => {
    esquecerTrocaFeita();
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    renderHook(() => usePushRegistration());
    const push = { request: { content: { title: 'Troca feita', body: 'Sua posicao foi atualizada', data: { type: 'SWAP_OFFER_ACCEPTED' } } } };
    recebido?.(push);
    recebido?.(push);
    expect(alerta).toHaveBeenCalledTimes(1);
    expect(alerta).toHaveBeenCalledWith('Troca feita', 'Sua posição na fila foi atualizada.');
  });

  // adiar-corte-so-popup / troca-de-vez-pedido-nao-aparece (Backend 29b3a89): com o app aberto, o pedido novo faz
  // a lista buscar e o convite de troca abrir; nada de aviso com OK por cima.
  it('pedido de troca novo: pede a busca da lista e não mostra o aviso com OK', () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    useConviteDeTrocaStore.setState({ buscasPedidas: 0 });
    renderHook(() => usePushRegistration());
    recebido?.({
      request: { content: { title: 'Troca de posição', body: 'Um cliente pediu para passar na sua frente', data: { type: 'SWAP_OFFER_CREATED' } } },
    });
    expect(useConviteDeTrocaStore.getState().buscasPedidas).toBe(1);
    expect(alerta).not.toHaveBeenCalled();
  });

  // vagas-e-monitoramento (CLI-1, DEC-191): a vaga abre o convite; o "preenchida" marca o da tela; sem aviso com OK.
  it('vaga: VACANCY_OPEN busca e abre o convite; VACANCY_FILLED marca preenchida', async () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockMostrarVaga.mockClear();
    renderHook(() => usePushRegistration());
    recebido?.({ request: { content: { title: 'Abriu uma vaga', body: 'Vaga às 14:30', data: { type: 'VACANCY_OPEN', vacancyId: 'v1' } } } });
    expect(mockMostrarVaga).toHaveBeenCalledWith('v1');
    useVagaStore.getState().abrir({ id: 'v1' } as never);
    recebido?.({ request: { content: { title: 'Vaga preenchida', body: 'x', data: { type: 'VACANCY_FILLED', vacancyId: 'v1' } } } });
    expect(useVagaStore.getState().preenchida).toBe(true);
    useVagaStore.getState().fechar();
    expect(alerta).not.toHaveBeenCalled();
  });

  it('vaga: o toque no VACANCY_OPEN abre o convite; o do preenchida só fecha a notificação', () => {
    mockMostrarVaga.mockClear();
    renderHook(() => usePushRegistration());
    tocou?.(resposta('n-vaga', undefined, { type: 'VACANCY_OPEN', vacancyId: 'v2' }));
    expect(mockMostrarVaga).toHaveBeenCalledWith('v2');
    tocou?.(resposta('n-cheia', undefined, { type: 'VACANCY_FILLED', vacancyId: 'v2' }));
    expect(mockMostrarVaga).toHaveBeenCalledTimes(1);
    expect(n.dismissNotificationAsync).toHaveBeenCalledWith('n-cheia');
  });

  // pedido-unico-de-troca (DEC-294, 7): a recusa do meu pedido, com o app aberto e pelo toque, avisa uma vez.
  it('SWAP_OFFER_REFUSED: o aviso de recusa sai uma vez por pedido, recebido ou tocado', () => {
    esquecerRecusas();
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    renderHook(() => usePushRegistration());
    recebido?.({ request: { content: { title: 'Pedido recusado', body: 'x', data: { type: 'SWAP_OFFER_REFUSED', swapOfferId: 'of9' } } } });
    tocou?.(resposta('n-recusa', undefined, { type: 'SWAP_OFFER_REFUSED', swapOfferId: 'of9' }));
    expect(alerta).toHaveBeenCalledTimes(1);
    expect(alerta).toHaveBeenCalledWith('Pedido recusado', expect.any(String), [{ text: 'Oferecer a qualquer um da fila' }]);
    expect(n.dismissNotificationAsync).toHaveBeenCalledWith('n-recusa');
  });

  // pedido-unico-de-troca (DEC-294): o toque no push do pedido de troca abre a tela da troca de novo.
  it('o toque no SWAP_OFFER_CREATED esquece as já mostradas e pede a busca', () => {
    useConviteDeTrocaStore.setState({ jaMostradas: ['of1'], buscasPedidas: 0 });
    renderHook(() => usePushRegistration());
    tocou?.(resposta('n-troca', undefined, { type: 'SWAP_OFFER_CREATED', attendanceId: 'a1' }));
    expect(useConviteDeTrocaStore.getState().jaMostradas).toEqual([]);
    expect(useConviteDeTrocaStore.getState().buscasPedidas).toBe(1);
  });

  it('vaga: o botão Quero abre o convite, como o toque no corpo (DEC-322)', () => {
    mockMostrarVaga.mockClear();
    renderHook(() => usePushRegistration());
    tocou?.(resposta('n-quero', 'QUERO', { type: 'VACANCY_OPEN', vacancyId: 'v3' }));
    expect(mockMostrarVaga).toHaveBeenCalledWith('v3');
  });

  it('push sem texto não mostra nada', () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    renderHook(() => usePushRegistration());
    recebido?.({ request: { content: { title: '', body: '', data: {} } } });
    expect(alerta).not.toHaveBeenCalled();
  });

  it('a vez adiantada vira a pergunta com "Topo"', () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    renderHook(() => usePushRegistration());
    recebido?.({
      request: { content: { body: 'Quer ir?', data: { type: 'EARLIER_TURN_OFFERED', attendanceId: 'a1' } } },
    });
    expect(mockOferecer).toHaveBeenCalledWith('a1', 'Quer ir?');
    expect(alerta).not.toHaveBeenCalled();
  });

  // pagar-ao-finalizar-corte (24/10): o corte finalizado com pagamento pendente abre o modal de pagar, sem aviso.
  it('PAYMENT_PENDING com o app aberto abre o modal de pagar, sem Alert', () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    renderHook(() => usePushRegistration());
    recebido?.({ request: { content: { title: 'Pagamento pendente', body: 'R$ 30,00', data: { type: 'PAYMENT_PENDING', attendanceId: 'a9' } } } });
    expect(usePendenciaStore.getState()).toMatchObject({ pagando: 'a9', recusado: false });
    expect(alerta).not.toHaveBeenCalled();
    usePendenciaStore.getState().fechar();
  });

  // varredura-de-qa (DEC-488): os dois avisos com o app aberto que nao tinham caso.
  it('SUDDEN_DROP com o app aberto abre o popup do horário novo, sem Alert', () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    useQuedaBruscaStore.getState().fechar();
    renderHook(() => usePushRegistration());
    const ate = '2026-12-23T15:10:00Z';
    recebido?.({
      request: { content: { title: 'Sua vez adiantou', body: 'x', data: { type: 'SUDDEN_DROP', attendanceId: 'a7', newTime: '2026-12-23T15:20:00Z', windowUntil: ate } } },
    });
    expect(useQuedaBruscaStore.getState()).toMatchObject({ queda: { attendanceId: 'a7', janelaAte: Date.parse(ate) }, opcoes: false });
    expect(useQuedaBruscaStore.getState().queda?.horario).toMatch(/^\d{2}:20$/);
    expect(alerta).not.toHaveBeenCalled();
    useQuedaBruscaStore.getState().fechar();
  });

  // cliente-em-duas-lojas (DEC-599): com o app aberto ou pelo toque, o aviso busca o par; nunca um Alert com OK.
  it('ATTENDANCES_OVERLAP abre o aviso de horários que cruzam, com o app aberto e pelo toque', () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    renderHook(() => usePushRegistration());
    const data = { type: 'ATTENDANCES_OVERLAP', attendanceIds: '["a1","b1"]' };
    recebido?.({ request: { content: { title: 'Seus horários podem se cruzar', body: 'x', data } } });
    expect(mockMostrarCruzamento).toHaveBeenLastCalledWith(['a1', 'b1']);
    tocou?.(resposta('n-cruza', undefined, data));
    expect(mockMostrarCruzamento).toHaveBeenCalledTimes(2);
    expect(n.dismissNotificationAsync).toHaveBeenCalledWith('n-cruza');
    expect(alerta).not.toHaveBeenCalled();
  });

  it('PAYMENT_REFUSED com o app aberto pergunta; "Agora não" não abre nada e "Pagar" abre o pagamento recusado', () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    usePendenciaStore.getState().fechar();
    renderHook(() => usePushRegistration());
    recebido?.({ request: { content: { title: 'Pagamento não recebido', body: 'Confira o Pix.', data: { type: 'PAYMENT_REFUSED', attendanceId: 'a8' } } } });
    expect(alerta).toHaveBeenCalledTimes(1);
    const botoes = alerta.mock.calls[0][2] as { text: string; onPress?: () => void }[];
    expect(botoes.map((b) => b.text)).toEqual(['Agora não', 'Pagar']);
    botoes[0].onPress?.();
    expect(usePendenciaStore.getState().pagando).toBeNull();
    botoes[1].onPress?.();
    expect(usePendenciaStore.getState()).toMatchObject({ pagando: 'a8', recusado: true });
    usePendenciaStore.getState().fechar();
  });

  // codigo-de-inicio (DEC-303): iniciou sem o código; a pergunta no lugar do aviso com OK.
  it('START_WITHOUT_CODE abre o "Foi você?", sem aviso com OK', () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    renderHook(() => usePushRegistration());
    recebido?.({ request: { content: { title: 'Foi você?', body: 'x', data: { type: 'START_WITHOUT_CODE', attendanceId: 'a5' } } } });
    expect(mockPerguntarSemCodigo).toHaveBeenCalledWith('a5');
    expect(alerta).not.toHaveBeenCalled();
  });

  it('a vez adiantada sem corpo manda texto vazio', () => {
    renderHook(() => usePushRegistration());
    recebido?.({ request: { content: { data: { type: 'EARLIER_TURN_OFFERED', attendanceId: 'a1' } } } });
    expect(mockOferecer).toHaveBeenCalledWith('a1', '');
  });

  it('desmontar tira os listeners', () => {
    const { unmount } = renderHook(() => usePushRegistration());
    unmount();
    expect(removerRecebido).toHaveBeenCalled();
    expect(removerToque).toHaveBeenCalled();
  });
});

describe('usePushRegistration — toque na notificação', () => {
  it('o toque navega pela rota do tipo', () => {
    renderHook(() => usePushRegistration());
    tocou?.(resposta('n1'));
    expect(mockNavigate).toHaveBeenCalledTimes(1);
  });

  it('o mesmo toque pelos dois caminhos navega uma vez só', async () => {
    n.getLastNotificationResponseAsync.mockResolvedValue(resposta('n1'));
    renderHook(() => usePushRegistration());
    await act(async () => {});
    tocou?.(resposta('n1'));
    expect(mockNavigate).toHaveBeenCalledTimes(1);
  });

  it('o toque no START_WITHOUT_CODE fecha a notificação e abre o "Foi você?"', () => {
    renderHook(() => usePushRegistration());
    tocou?.(resposta('n7', undefined, { type: 'START_WITHOUT_CODE', attendanceId: 'a5' }));
    expect(n.dismissNotificationAsync).toHaveBeenCalledWith('n7');
    expect(mockPerguntarSemCodigo).toHaveBeenCalledWith('a5');
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('o OK só fecha a notificação', () => {
    renderHook(() => usePushRegistration());
    tocou?.(resposta('n2', 'OK'));
    expect(n.dismissNotificationAsync).toHaveBeenCalledWith('n2');
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('a oferta de troca (TROCA) tem Trocar (abre o app) e Recusar (só fecha), DEC-321', () => {
    renderHook(() => usePushRegistration());
    expect(n.setNotificationCategoryAsync).toHaveBeenCalledWith('TROCA', [
      { identifier: 'CONFIRMAR', buttonTitle: 'Trocar', options: { opensAppToForeground: true } },
      { identifier: 'AGORA_NAO', buttonTitle: 'Recusar', options: { opensAppToForeground: false } },
    ]);
  });

  it('CONFIRMAR da troca abre a fila e aceita', () => {
    renderHook(() => usePushRegistration());
    const data = { type: 'SWAP_OFFERED', offerId: 'o1' };
    tocou?.(resposta('n5', 'CONFIRMAR', data));
    expect(n.dismissNotificationAsync).toHaveBeenCalledWith('n5');
    expect(mockNavigate).toHaveBeenCalledWith('fila');
    expect(mockResponder).toHaveBeenCalledWith('n5', 'CONFIRMAR', data);
  });

  // push-acoes-por-pergunta (24/10, Backend 7584964): a pergunta da tela vira botão.
  it('as categorias das perguntas: Trocar/Recusar e Aceitar/Manter, nenhum abre o app (push-resolve-sem-abrir-o-app)', () => {
    renderHook(() => usePushRegistration());
    expect(n.setNotificationCategoryAsync).toHaveBeenCalledWith('TROCAR_RECUSAR', [
      { identifier: 'TROCAR', buttonTitle: 'Trocar', options: { opensAppToForeground: false } },
      { identifier: 'RECUSAR', buttonTitle: 'Recusar', options: { opensAppToForeground: false } },
    ]);
    expect(n.setNotificationCategoryAsync).toHaveBeenCalledWith('ACEITAR_MANTER', [
      { identifier: 'ACEITAR', buttonTitle: 'Aceitar', options: { opensAppToForeground: false } },
      { identifier: 'MANTER', buttonTitle: 'Manter', options: { opensAppToForeground: false } },
    ]);
  });

  it('Trocar e Aceitar respondem ali mesmo: aceitam sem navegar', () => {
    renderHook(() => usePushRegistration());
    const pedido = { type: 'SWAP_REQUESTED', swapRequestId: 'r1' };
    tocou?.(resposta('n10', 'TROCAR', pedido));
    expect(mockResponder).toHaveBeenCalledWith('n10', 'TROCAR', pedido);
    const adiantada = { type: 'EARLIER_TURN_OFFERED', attendanceId: 'a1' };
    tocou?.(resposta('n11', 'ACEITAR', adiantada));
    expect(mockResponder).toHaveBeenCalledWith('n11', 'ACEITAR', adiantada);
    expect(n.dismissNotificationAsync).toHaveBeenCalledWith('n10');
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('Recusar nega o pedido de troca; Manter só fecha, sem chamar nada', () => {
    renderHook(() => usePushRegistration());
    const pedido = { type: 'SWAP_REQUESTED', swapRequestId: 'r1' };
    tocou?.(resposta('n12', 'RECUSAR', pedido));
    expect(mockResponder).toHaveBeenCalledWith('n12', 'RECUSAR', pedido);
    tocou?.(resposta('n13', 'MANTER', { type: 'EARLIER_TURN_OFFERED', attendanceId: 'a1' }));
    expect(n.dismissNotificationAsync).toHaveBeenCalledWith('n13');
    expect(mockResponder).toHaveBeenCalledTimes(1);
  });

  it('AGENDA_OPENED: o toque leva ao agendamento do profissional', () => {
    renderHook(() => usePushRegistration());
    tocou?.(resposta('n16', 'default', { type: 'AGENDA_OPENED', establishmentId: 'e1', professionalId: 'p1' }));
    expect(mockAbrirLoja).toHaveBeenCalledWith('e1', 'p1');
    expect(n.dismissNotificationAsync).toHaveBeenCalledWith('n16');
  });

  // varredura-de-qa (DEC-488): os tres toques que nao tinham caso.
  it.each(['OPEN_WATCH_OPENED', 'OPEN_WATCH_QUEUE_MOVING'])('%s: o toque leva à loja, no profissional', (type) => {
    renderHook(() => usePushRegistration());
    tocou?.(resposta('n-abriu', undefined, { type, establishment_id: 'e2', professional_id: 'p2' }));
    expect(mockAbrirLoja).toHaveBeenCalledWith('e2', 'p2');
    expect(n.dismissNotificationAsync).toHaveBeenCalledWith('n-abriu');
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('SUDDEN_DROP: o toque abre o popup do horário; sem janela, sem prazo', () => {
    useQuedaBruscaStore.getState().fechar();
    renderHook(() => usePushRegistration());
    tocou?.(resposta('n-queda', undefined, { type: 'SUDDEN_DROP', attendanceId: 'a7', newTime: 'null', windowUntil: 'null' }));
    expect(useQuedaBruscaStore.getState().queda).toEqual({ attendanceId: 'a7', horario: null, janelaAte: null });
    expect(n.dismissNotificationAsync).toHaveBeenCalledWith('n-queda');
    expect(mockNavigate).not.toHaveBeenCalled();
    useQuedaBruscaStore.getState().fechar();
  });

  it('PAYMENT_CONFIRMED ("Recebi"): o toque abre o pagamento, sem o aviso de recusado', () => {
    usePendenciaStore.getState().fechar();
    renderHook(() => usePushRegistration());
    tocou?.(resposta('n-recebi', undefined, { type: 'PAYMENT_CONFIRMED', attendanceId: 'a6' }));
    expect(usePendenciaStore.getState()).toMatchObject({ pagando: 'a6', recusado: false });
    expect(n.dismissNotificationAsync).toHaveBeenCalledWith('n-recebi');
    expect(mockNavigate).not.toHaveBeenCalled();
    usePendenciaStore.getState().fechar();
  });

  // aviso-de-horario-ocupado (DEC-515)
  it('CUT_EXPIRED com SLOT_TAKEN: o toque leva aos horários do profissional; sem o motivo, não', () => {
    renderHook(() => usePushRegistration());
    const dados = { type: 'CUT_EXPIRED', cutRequestId: 'c1', establishmentId: 'e1', professionalId: 'p1' };
    tocou?.(resposta('n40', 'default', dados));
    expect(mockAbrirLoja).not.toHaveBeenCalled();
    tocou?.(resposta('n41', 'default', { ...dados, reason: 'SLOT_TAKEN' }));
    expect(mockAbrirLoja).toHaveBeenCalledWith('e1', 'p1');
    expect(n.dismissNotificationAsync).toHaveBeenCalledWith('n41');
  });

  it('PAYMENT_PENDING e PAYMENT_REFUSED (categoria PAGAR) abrem o pagamento do atendimento', () => {
    renderHook(() => usePushRegistration());
    tocou?.(resposta('n14', 'PAGAR', { type: 'PAYMENT_PENDING', attendanceId: 'a9' }));
    expect(usePendenciaStore.getState()).toMatchObject({ pagando: 'a9', recusado: false });
    tocou?.(resposta('n15', 'PAGAR', { type: 'PAYMENT_REFUSED', attendanceId: 'a8' }));
    expect(usePendenciaStore.getState()).toMatchObject({ pagando: 'a8', recusado: true });
    usePendenciaStore.getState().fechar();
  });

  it('AGORA NÃO só fecha a notificação', () => {
    renderHook(() => usePushRegistration());
    tocou?.(resposta('n6', 'AGORA_NAO', { type: 'SWAP_REQUESTED', swapRequestId: 'r1' }));
    expect(n.dismissNotificationAsync).toHaveBeenCalledWith('n6');
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(mockResponder).not.toHaveBeenCalled();
  });

  it('o OK com falha ao fechar não quebra', async () => {
    n.dismissNotificationAsync.mockRejectedValue(new Error('x'));
    renderHook(() => usePushRegistration());
    tocou?.(resposta('n3', 'OK'));
    await act(async () => {});
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('sem a última resposta (erro), segue sem navegar', async () => {
    n.getLastNotificationResponseAsync.mockRejectedValue(new Error('x'));
    renderHook(() => usePushRegistration());
    await act(async () => {});
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});

describe('usePushRegistration — o que sobra (cobertura-98)', () => {
  // DEC-305: no Android a biblioteca publica a notificação se o banner OU a lista for true.
  it('com o app aberto, nem banner nem notificação na barra (o modal já diz)', async () => {
    await expect(handlerDoModulo.handleNotification()).resolves.toEqual({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: true,
      shouldSetBadge: false,
    });
  });

  it('canais, categorias e o fechar da troca recusando não derrubam nada', async () => {
    const antes = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    n.setNotificationChannelAsync.mockRejectedValue(new Error('x'));
    n.setNotificationCategoryAsync.mockRejectedValue(new Error('x'));
    n.dismissNotificationAsync.mockRejectedValue(new Error('x'));
    try {
      renderHook(() => usePushRegistration());
      tocou?.(resposta('n7', 'CONFIRMAR', { type: 'SWAP_OFFERED', offerId: 'o1' }));
      await act(async () => {});
      expect(mockNavigate).toHaveBeenCalledWith('fila');
    } finally {
      Object.defineProperty(Platform, 'OS', { value: antes, configurable: true });
    }
  });

  it('sem o projectId do app.json, usa o do EAS', async () => {
    const C = jest.requireMock('expo-constants') as Record<string, unknown>;
    const config = C.expoConfig;
    C.expoConfig = undefined;
    C.easConfig = { projectId: 'eas' };
    try {
      renderHook(() => usePushRegistration());
      await waitFor(() => expect(n.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'eas' }));
    } finally {
      C.expoConfig = config;
      delete C.easConfig;
    }
  });

  it('erro sem mensagem: a tentativa e a falha ficam no painel pelo texto do erro', async () => {
    jest.useFakeTimers();
    try {
      mockRegisterDevice.mockRejectedValueOnce('caiu').mockRejectedValueOnce({ response: { status: 400 } });
      renderHook(() => usePushRegistration());
      await waitFor(() => expect(usePushDiagnosticsStore.getState().envio).toBe('tentando'));
      await act(async () => {
        jest.advanceTimersByTime(3_000);
      });
      await waitFor(() => expect(usePushDiagnosticsStore.getState().envio).toBe('falhou'));
    } finally {
      jest.useRealTimers();
    }
  });

  it('push sem data vira aviso normal', () => {
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    renderHook(() => usePushRegistration());
    recebido?.({ request: { content: { title: 'Oi', body: 'b' } } });
    expect(alerta).toHaveBeenCalledWith('Oi', 'b', [{ text: 'OK' }]);
  });
});

// log-de-falha-na-abertura (DEC-152): em modo seguro, ou antes de o aparelho responder, o push em segundo plano fica parado.
describe('usePushRegistration — modo seguro', () => {
  const entrar = () => {
    useAuthStore.setState({ isAuthenticated: true, accessToken: 'tk', user: { id: 'u1' } } as never);
    useFirstRunStore.setState({ pushAsked: true } as never);
  };

  it('em modo seguro: nao cria canal nem categoria e nao pede o token', async () => {
    useModoSeguroStore.setState({ lido: true, seguro: true, quedas: 2 });
    entrar();
    renderHook(() => usePushRegistration());
    await act(async () => {});
    expect(n.setNotificationChannelAsync).not.toHaveBeenCalled();
    expect(n.setNotificationCategoryAsync).not.toHaveBeenCalled();
    expect(n.getExpoPushTokenAsync).not.toHaveBeenCalled();
  });

  it('antes de o aparelho responder (lido=false): espera, e registra quando chega a resposta normal', async () => {
    useModoSeguroStore.setState({ lido: false, seguro: false, quedas: 0 });
    entrar();
    renderHook(() => usePushRegistration());
    await act(async () => {});
    expect(n.getExpoPushTokenAsync).not.toHaveBeenCalled();
    await act(async () => {
      useModoSeguroStore.getState().definir(false, 0);
    });
    await waitFor(() => expect(n.getExpoPushTokenAsync).toHaveBeenCalled());
  });
});
