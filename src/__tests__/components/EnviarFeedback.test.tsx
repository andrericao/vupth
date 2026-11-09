import { Alert } from 'react-native';
import { fireEvent, waitFor } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { contadorDoFeedback, EnviarFeedback, mensagemDoFeedback } from '@components/EnviarFeedback';
import { feedbackAppService } from '@services/feedbackAppService';
import { useAuthStore } from '@stores/authStore';

jest.mock('expo-secure-store');
jest.mock('@services/feedbackAppService', () => ({ feedbackAppService: { enviar: jest.fn() } }));
jest.setTimeout(30000);

// feedback-no-app (DEC-167): caixa de texto e enviar, sem sair do app; confirma "Obrigado".
describe('EnviarFeedback', () => {
  let alerta: jest.SpyInstance;
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ accessToken: 'tok' });
    alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });
  afterEach(() => alerta.mockRestore());

  // feedback-caixa-maior (André, 07/11)
  it('convida a escrever: título, texto de exemplo e caixa de várias linhas', () => {
    const t = renderWithProviders(<EnviarFeedback visivel onFechar={jest.fn()} />);
    expect(t.getByText('Queremos ouvir você')).toBeTruthy();
    const caixa = t.getByTestId('feedback-texto');
    expect(caixa.props.placeholder).toContain('Pode escrever à vontade');
    expect(caixa.props.multiline).toBe(true);
    expect(caixa.props.maxLength).toBe(1000);
    expect(caixa.props.style.minHeight).toBeGreaterThanOrEqual(100);
  });

  // cancelar-do-feedback-ainda-cortado (André, 08/11; espelha o Partner 34d845d): a caixa tem teto.
  it('a caixa de texto tem teto: o texto longo rola dentro dela e os botões seguem na tela', () => {
    const t = renderWithProviders(<EnviarFeedback visivel onFechar={jest.fn()} />);
    const estilo = t.getByTestId('feedback-texto').props.style;
    expect(estilo.maxHeight).toBeLessThanOrEqual(140);
    expect(estilo.maxHeight).toBeGreaterThanOrEqual(estilo.minHeight);
    fireEvent.changeText(t.getByTestId('feedback-texto'), 'linha\n'.repeat(30));
    expect(t.getByTestId('feedback-cancelar')).toBeTruthy();
  });

  it('o contador só aparece perto do teto do Backend', () => {
    expect(contadorDoFeedback(899)).toBeNull();
    expect(contadorDoFeedback(900)).toBe('900 de 1000');
    const t = renderWithProviders(<EnviarFeedback visivel onFechar={jest.fn()} />);
    fireEvent.changeText(t.getByTestId('feedback-texto'), 'a'.repeat(100));
    expect(t.queryByTestId('feedback-contador')).toBeNull();
    fireEvent.changeText(t.getByTestId('feedback-texto'), 'a'.repeat(950));
    expect(t.getByText('950 de 1000')).toBeTruthy();
  });

  it('Enviar só vale com texto; manda o texto, o app CLIENT e agradece', async () => {
    (feedbackAppService.enviar as jest.Mock).mockResolvedValue({});
    const onFechar = jest.fn();
    const t = renderWithProviders(<EnviarFeedback visivel onFechar={onFechar} />);
    fireEvent.press(t.getByTestId('feedback-enviar'));
    expect(feedbackAppService.enviar).not.toHaveBeenCalled();
    fireEvent.changeText(t.getByTestId('feedback-texto'), '  a fila é ótima  ');
    fireEvent.press(t.getByTestId('feedback-enviar'));
    await waitFor(() => expect(onFechar).toHaveBeenCalled());
    expect(feedbackAppService.enviar).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'a fila é ótima', app: 'CLIENT', device: expect.any(String) }),
      'tok',
    );
    expect(alerta).toHaveBeenCalledWith('Obrigado!', expect.any(String));
  });

  it('falha: avisa, não fecha e guarda o que a pessoa digitou', async () => {
    (feedbackAppService.enviar as jest.Mock).mockRejectedValue({ response: { status: 500 } });
    const onFechar = jest.fn();
    const t = renderWithProviders(<EnviarFeedback visivel onFechar={onFechar} />);
    fireEvent.changeText(t.getByTestId('feedback-texto'), 'algo');
    fireEvent.press(t.getByTestId('feedback-enviar'));
    await waitFor(() => expect(alerta).toHaveBeenCalledWith('Não enviou', expect.any(String)));
    expect(onFechar).not.toHaveBeenCalled();
    expect(t.getByTestId('feedback-texto').props.value).toBe('algo');
  });

  it('sem sessão não envia', () => {
    useAuthStore.setState({ accessToken: null });
    const t = renderWithProviders(<EnviarFeedback visivel onFechar={jest.fn()} />);
    fireEvent.changeText(t.getByTestId('feedback-texto'), 'algo');
    fireEvent.press(t.getByTestId('feedback-enviar'));
    expect(feedbackAppService.enviar).not.toHaveBeenCalled();
  });

  it('Cancelar fecha sem enviar', () => {
    const onFechar = jest.fn();
    const t = renderWithProviders(<EnviarFeedback visivel onFechar={onFechar} />);
    fireEvent.press(t.getByTestId('feedback-cancelar'));
    expect(onFechar).toHaveBeenCalled();
    expect(feedbackAppService.enviar).not.toHaveBeenCalled();
  });

  it('o limite diário (429 FEEDBACK_LIMIT) ganha a frase gentil', () => {
    expect(mensagemDoFeedback({ response: { status: 429 } })).toMatch(/Amanhã/);
    expect(mensagemDoFeedback({ response: { data: { code: 'FEEDBACK_LIMIT' } } })).toMatch(/Amanhã/);
    expect(mensagemDoFeedback(new Error('x'))).toMatch(/Tente de novo/);
  });
});
