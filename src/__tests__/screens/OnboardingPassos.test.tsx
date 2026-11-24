import { act, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderWithProviders } from '../utils/renderWithProviders';
import { Onboarding } from '@screens/Onboarding';
import { PASSOS_DO_ONBOARDING } from '@domain/passosDoOnboarding';

// O onboarding e uma conversa em tres passos: estes testes prendem o que a
// pessoa ve em cada um e o que cada toque faz. O que sustenta a tela (um
// assunto por passo, progresso, "Pular" a vista, conta so depois do valor) so
// vale se continuar verdadeiro depois do proximo refactor.

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true }),
}));
jest.mock('expo-updates', () => ({ runtimeVersion: '1.0.3', createdAt: new Date(2026, 9, 3, 12, 0) }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: { commit: 'C65338E7F00D' } } } }));

const mockGoToLogin = jest.fn();
let mockLojas: { open_status: string; is_open?: boolean }[] | undefined | object = [];
jest.mock('@routes/navigationRef', () => ({ goToLoginAfterOnboarding: () => mockGoToLogin() }));
jest.mock('@hooks/useEstablishments', () => ({ useEstablishments: () => ({ data: mockLojas }) }));
const mockMarcarVisto = jest.fn().mockResolvedValue(undefined);
jest.mock('@stores/firstRunStore', () => ({
  useFirstRunStore: (sel: (s: { markOnboardingSeen: () => Promise<void> }) => unknown) =>
    sel({ markOnboardingSeen: mockMarcarVisto }),
}));

/** Toca no botao do passo atual e espera a tela do passo seguinte montar. */
async function avancar(getByTestId: (id: string) => unknown) {
  await act(async () => {
    fireEvent.press(getByTestId('onboarding-cta') as never);
  });
}

describe('Onboarding — tres passos', () => {
  beforeEach(() => {
    mockGoToLogin.mockClear();
    mockMarcarVisto.mockClear();
    mockLojas = [];
  });

  it('abre no primeiro passo, com titulo, frase e o botao de seguir', () => {
    const { getByTestId, getByText } = renderWithProviders(<Onboarding />);
    expect(getByTestId('onboarding-titulo')).toHaveTextContent('Chega de fila');
    expect(getByTestId('onboarding-frase')).toHaveTextContent(PASSOS_DO_ONBOARDING[0].frase);
    expect(within(getByTestId('onboarding-cta')).getByText('Continuar')).toBeTruthy();
    expect(getByText('Pular')).toBeTruthy();
    // A conta so aparece depois do valor: no primeiro passo nao ha login.
    expect(() => getByTestId('onboarding-login')).toThrow();
  });

  it('cada passo troca a vinheta, o titulo e a frase — uma ideia por tela', async () => {
    const { getByTestId, queryByTestId } = renderWithProviders(<Onboarding />);

    expect(getByTestId('vinheta-fila')).toBeTruthy();
    await avancar(getByTestId);

    expect(getByTestId('onboarding-titulo')).toHaveTextContent('No seu tempo');
    expect(getByTestId('onboarding-frase')).toHaveTextContent(PASSOS_DO_ONBOARDING[1].frase);
    expect(getByTestId('vinheta-vez')).toBeTruthy();
    expect(queryByTestId('vinheta-fila')).toBeNull();

    await avancar(getByTestId);
    expect(getByTestId('onboarding-titulo')).toHaveTextContent('Perto de você');
    expect(getByTestId('vinheta-perto')).toBeTruthy();
  });

  it('o progresso anda de 1 a 3 e o ultimo passo nao tem "Pular"', async () => {
    const { getByTestId, queryByText } = renderWithProviders(<Onboarding />);

    const progresso = () => getByTestId('onboarding-progresso').props.accessibilityValue;
    expect(progresso()).toEqual({ min: 1, max: 3, now: 1 });
    expect(queryByText('Pular')).toBeTruthy();

    await avancar(getByTestId);
    expect(progresso()).toEqual({ min: 1, max: 3, now: 2 });

    await avancar(getByTestId);
    expect(progresso()).toEqual({ min: 1, max: 3, now: 3 });
    // No ultimo passo o proprio botao leva pro app: "Pular" sairia como um
    // segundo caminho pro mesmo lugar, na hora da decisao.
    expect(queryByText('Pular')).toBeNull();
  });

  it('no ultimo passo o botao diz o que acontece e o login aparece', async () => {
    const { getByTestId, getByText } = renderWithProviders(<Onboarding />);
    await avancar(getByTestId);
    await avancar(getByTestId);

    expect(within(getByTestId('onboarding-cta')).getByText('Ver filas perto de mim')).toBeTruthy();
    expect(getByTestId('onboarding-login')).toBeTruthy();
    // "Entrar" nao e a pilula verde: o verde e da acao de entrar no app.
    expect(getByText('Entrar')).toBeTruthy();
  });

  it('o ultimo passo entra como visitante: marca como visto e nao pede conta', async () => {
    const { getByTestId } = renderWithProviders(<Onboarding />);
    await avancar(getByTestId);
    await avancar(getByTestId);
    await avancar(getByTestId);

    await waitFor(() => expect(mockMarcarVisto).toHaveBeenCalled());
    expect(mockGoToLogin).not.toHaveBeenCalled();
  });

  it('"Pular" sai da conversa em qualquer passo, sem passar pelos outros', async () => {
    const { getByTestId } = renderWithProviders(<Onboarding />);
    await act(async () => {
      fireEvent.press(getByTestId('onboarding-pular'));
    });
    await waitFor(() => expect(mockMarcarVisto).toHaveBeenCalled());
    expect(mockGoToLogin).not.toHaveBeenCalled();
  });

  it('"Entrar" no ultimo passo vai pro login (quem ja tem conta)', async () => {
    const { getByTestId } = renderWithProviders(<Onboarding />);
    await avancar(getByTestId);
    await avancar(getByTestId);
    await act(async () => {
      fireEvent.press(getByTestId('onboarding-login'));
    });
    await waitFor(() => expect(mockGoToLogin).toHaveBeenCalled());
    expect(mockMarcarVisto).toHaveBeenCalled();
  });

  describe('a prova social do ultimo passo', () => {
    it('so aparece no ultimo passo: e o fecho, ao lado da decisao', async () => {
      mockLojas = [{ open_status: 'OPEN' }, { open_status: 'OPEN' }];
      const { getByTestId, queryByTestId, queryByText } = renderWithProviders(<Onboarding />);

      expect(queryByTestId('onboarding-prova')).toBeNull();
      expect(queryByText(/aberto/)).toBeNull();

      await avancar(getByTestId);
      expect(queryByTestId('onboarding-prova')).toBeNull();

      await avancar(getByTestId);
      expect(getByTestId('onboarding-prova')).toBeTruthy();
      expect(getByTestId('onboarding-prova')).toHaveTextContent(
        '2 lugares abertos agora perto de você'
      );
    });

    it('uma loja aberta: no singular', async () => {
      mockLojas = [{ open_status: 'OPEN' }, { open_status: 'OPEN', is_open: false }];
      const { getByTestId } = renderWithProviders(<Onboarding />);
      await avancar(getByTestId);
      await avancar(getByTestId);
      expect(getByTestId('onboarding-prova')).toHaveTextContent(
        '1 lugar aberto agora perto de você'
      );
    });

    it('sem loja aberta, a linha some', async () => {
      mockLojas = [{ open_status: 'CLOSED' }];
      const { getByTestId, queryByTestId } = renderWithProviders(<Onboarding />);
      await avancar(getByTestId);
      await avancar(getByTestId);
      expect(queryByTestId('onboarding-prova')).toBeNull();
    });

    // Ja quebrou a abertura inteira: a resposta veio num objeto e a tela morreu
    // em "establishments.filter is not a function". A entrada do app nao pode
    // depender do formato de uma resposta de rede pra abrir.
    it('resposta que nao e lista nao derruba a tela', async () => {
      mockLojas = { env: 'local' };
      const { getByTestId, queryByTestId } = renderWithProviders(<Onboarding />);
      await avancar(getByTestId);
      await avancar(getByTestId);
      expect(queryByTestId('onboarding-prova')).toBeNull();
      expect(getByTestId('onboarding-cta')).toBeTruthy();
    });
  });
});
