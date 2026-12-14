import { Alert } from 'react-native';

import { perguntarInicioSemCodigo, esquecerPerguntados } from '@utils/inicioSemCodigo';
import { useAuthStore } from '@stores/authStore';

const mockResponder = jest.fn();
jest.mock('@services/codigoDeInicioService', () => ({
  codigoDeInicioService: { responderInicio: (...a: unknown[]) => mockResponder(...a) },
}));
jest.mock('expo-secure-store');

type Botao = { text: string; onPress?: () => void };
let alerta: jest.SpyInstance;

function botao(texto: string): Botao {
  const chamada = alerta.mock.calls.find((c) => c[0] === 'Foi você?');
  const b = (chamada?.[2] as Botao[]).find((x) => x.text === texto);
  if (!b) throw new Error(`sem o botão ${texto}`);
  return b;
}

async function tocar(texto: string) {
  botao(texto).onPress?.();
  await new Promise((r) => setImmediate(r));
}

// codigo-de-inicio (DEC-303): o profissional iniciou sem o código; o cliente confirma ou contesta.
describe('perguntarInicioSemCodigo', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    esquecerPerguntados();
    alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    useAuthStore.setState({ accessToken: 'tk' });
    mockResponder.mockResolvedValue({});
  });

  it('pergunta uma vez por atendimento; sem id, nada', () => {
    perguntarInicioSemCodigo('a1');
    perguntarInicioSemCodigo('a1');
    perguntarInicioSemCodigo(null);
    expect(alerta).toHaveBeenCalledTimes(1);
    expect(alerta.mock.calls[0][0]).toBe('Foi você?');
    expect(alerta.mock.calls[0][1]).toMatch(/Confirme para valerem cupom e prêmio\.$/);
    expect(alerta.mock.calls[0][3]).toEqual({ cancelable: false });
  });

  it('"Fui eu" confirma, sem outro aviso', async () => {
    perguntarInicioSemCodigo('a1');
    await tocar('Fui eu');
    expect(mockResponder).toHaveBeenCalledWith('a1', true, 'tk');
    expect(alerta).toHaveBeenCalledTimes(1);
  });

  it('"Não fui eu" contesta e diz que avisou', async () => {
    perguntarInicioSemCodigo('a1');
    await tocar('Não fui eu');
    expect(mockResponder).toHaveBeenCalledWith('a1', false, 'tk');
    expect(alerta).toHaveBeenLastCalledWith('Contestação enviada', 'Avisamos o VUPTH de que não foi você.');
  });

  it('já respondido (422 START_CONFIRMATION_NOT_PENDING): calado', async () => {
    mockResponder.mockRejectedValue({ response: { status: 422, data: { code: 'START_CONFIRMATION_NOT_PENDING' } } });
    perguntarInicioSemCodigo('a1');
    await tocar('Fui eu');
    expect(alerta).toHaveBeenCalledTimes(1);
  });

  it('outro erro avisa e deixa perguntar de novo', async () => {
    mockResponder.mockRejectedValue(new Error('rede'));
    perguntarInicioSemCodigo('a1');
    await tocar('Fui eu');
    expect(alerta).toHaveBeenLastCalledWith('Erro', 'Não foi possível enviar a sua resposta. Tente de novo pelo aviso.');
    perguntarInicioSemCodigo('a1');
    expect(alerta.mock.calls.filter((c) => c[0] === 'Foi você?')).toHaveLength(2);
  });

  it('sem login, não envia', async () => {
    useAuthStore.setState({ accessToken: null });
    perguntarInicioSemCodigo('a1');
    await tocar('Fui eu');
    expect(mockResponder).not.toHaveBeenCalled();
  });
});
