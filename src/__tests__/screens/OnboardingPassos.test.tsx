import { act, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderWithProviders } from '../utils/renderWithProviders';
import { Onboarding } from '@screens/Onboarding';
import { PASSOS_DO_ONBOARDING } from '@domain/passosDoOnboarding';
import { consumirGostoDoInicio, esquecerGostoDoInicio } from '@stores/gostoDoInicio';

// O onboarding e uma conversa em quatro passos: estes testes prendem o que a
// pessoa ve em cada um e o que cada toque faz. O que sustenta a tela (um
// assunto por passo, progresso, "Pular" a vista, pergunta que personaliza,
// conta so depois do valor) so vale se continuar verdadeiro depois do proximo
// refactor.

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

type Tela = ReturnType<typeof renderWithProviders>;

/** Toca no botao do passo atual. */
async function avancar(tela: Tela) {
  await act(async () => {
    fireEvent.press(tela.getByTestId('onboarding-cta'));
  });
}

/** Vai do primeiro passo ate o ultimo. */
async function irAoUltimo(tela: Tela) {
  for (let i = 0; i < 3; i++) await avancar(tela);
}

describe('Onboarding — quatro passos', () => {
  beforeEach(() => {
    mockGoToLogin.mockClear();
    mockMarcarVisto.mockClear();
    mockLojas = [];
    esquecerGostoDoInicio();
  });

  it('abre no primeiro passo, com titulo, frase e o botao de seguir', () => {
    const tela = renderWithProviders(<Onboarding />);
    const { getByTestId, getByText } = tela;
    expect(getByTestId('onboarding-titulo')).toHaveTextContent('Chega de fila');
    expect(getByTestId('onboarding-frase')).toHaveTextContent(PASSOS_DO_ONBOARDING[0].frase);
    expect(within(getByTestId('onboarding-cta')).getByText('Continuar')).toBeTruthy();
    expect(getByText('Pular')).toBeTruthy();
    // A conta so aparece depois do valor: no primeiro passo nao ha login.
    expect(() => getByTestId('onboarding-login')).toThrow();
  });

  it('cada passo troca o conteudo — uma ideia por tela', async () => {
    const tela = renderWithProviders(<Onboarding />);
    const { getByTestId, queryByTestId } = tela;

    expect(getByTestId('vinheta-fila')).toBeTruthy();
    await avancar(tela);

    expect(getByTestId('onboarding-titulo')).toHaveTextContent('No seu tempo');
    expect(getByTestId('onboarding-frase')).toHaveTextContent(PASSOS_DO_ONBOARDING[1].frase);
    expect(getByTestId('vinheta-vez')).toBeTruthy();
    expect(queryByTestId('vinheta-fila')).toBeNull();

    // O passo da pergunta nao tem vinheta: o painel dele e o controle.
    await avancar(tela);
    expect(getByTestId('onboarding-titulo')).toHaveTextContent('O que você procura?');
    expect(getByTestId('onboarding-opcoes')).toBeTruthy();
    expect(queryByTestId('vinheta-perto')).toBeNull();

    await avancar(tela);
    expect(getByTestId('onboarding-titulo')).toHaveTextContent('Perto de você');
    expect(getByTestId('vinheta-perto')).toBeTruthy();
  });

  it('o progresso anda de 1 a 4 e o ultimo passo nao tem "Pular"', async () => {
    const tela = renderWithProviders(<Onboarding />);
    const { getByTestId, queryByText } = tela;

    const progresso = () => getByTestId('onboarding-progresso').props.accessibilityValue;
    expect(progresso()).toEqual({ min: 1, max: 4, now: 1 });

    await avancar(tela);
    expect(progresso()).toEqual({ min: 1, max: 4, now: 2 });
    expect(queryByText('Pular')).toBeTruthy();

    await avancar(tela);
    expect(progresso()).toEqual({ min: 1, max: 4, now: 3 });
    expect(queryByText('Pular')).toBeTruthy();

    await avancar(tela);
    expect(progresso()).toEqual({ min: 1, max: 4, now: 4 });
    // No ultimo passo o proprio botao leva pro app: "Pular" sairia como um
    // segundo caminho pro mesmo lugar, na hora da decisao.
    expect(queryByText('Pular')).toBeNull();
  });

  it('no ultimo passo o botao diz o que acontece e o login aparece', async () => {
    const tela = renderWithProviders(<Onboarding />);
    await irAoUltimo(tela);

    const { getByTestId, getByText } = tela;
    expect(within(getByTestId('onboarding-cta')).getByText('Ver filas perto de mim')).toBeTruthy();
    expect(getByTestId('onboarding-login')).toBeTruthy();
    expect(getByText('Entrar')).toBeTruthy();
  });

  it('o ultimo passo entra como visitante: marca como visto e nao pede conta', async () => {
    const tela = renderWithProviders(<Onboarding />);
    await irAoUltimo(tela);
    await avancar(tela);

    await waitFor(() => expect(mockMarcarVisto).toHaveBeenCalled());
    expect(mockGoToLogin).not.toHaveBeenCalled();
  });

  it('"Pular" sai da conversa em qualquer passo, sem passar pelos outros', async () => {
    const tela = renderWithProviders(<Onboarding />);
    await act(async () => {
      fireEvent.press(tela.getByTestId('onboarding-pular'));
    });
    await waitFor(() => expect(mockMarcarVisto).toHaveBeenCalled());
    expect(mockGoToLogin).not.toHaveBeenCalled();
  });

  it('"Entrar" no ultimo passo vai pro login (quem ja tem conta)', async () => {
    const tela = renderWithProviders(<Onboarding />);
    await irAoUltimo(tela);
    await act(async () => {
      fireEvent.press(tela.getByTestId('onboarding-login'));
    });
    await waitFor(() => expect(mockGoToLogin).toHaveBeenCalled());
    expect(mockMarcarVisto).toHaveBeenCalled();
  });

  // A palavra do marca-texto saiu do tamanho padrao do Gluestack uma vez: o
  // Text de dentro carregava o fontSize dele e a palavra saia menor que o
  // resto do titulo ("No seu" grande, "tempo" pequeno dentro do verde). O
  // texto de dentro nao pode fixar tamanho — ele herda do titulo.
  describe('o marca-texto do título', () => {
    it('a palavra marcada leva o verde da marca em estilo próprio e não fixa tamanho', () => {
      const tela = renderWithProviders(<Onboarding />);
      const marcada = tela.getByText('fila');
      // O verde da marca vai em estilo proprio (o par fixo que nao troca de
      // tema) e o tamanho NAO e fixado aqui: quem manda no corpo da letra e o
      // titulo. Era o Text do Gluestack no lugar do Text do react-native que
      // quebrava as duas coisas.
      expect(marcada.props.style?.backgroundColor).toBe('#9FE870');
      expect(marcada.props.style?.fontSize).toBeUndefined();
    });
  });

  describe('a pergunta do passo 3', () => {
    it('mostra as quatro opcoes, nenhuma marcada de inicio', async () => {
      const tela = renderWithProviders(<Onboarding />);
      await avancar(tela);
      await avancar(tela);

      const grupo = within(tela.getByTestId('onboarding-opcoes'));
      for (const rotulo of ['Barbearia', 'Salão', 'Manicure', 'Sobrancelha']) {
        expect(grupo.getByText(rotulo)).toBeTruthy();
      }
      for (const id of ['BARBER', 'BEAUTY_SALON', 'NAIL_SALON', 'EYEBROW']) {
        expect(tela.getByTestId(`onboarding-opcao-${id}`).props.accessibilityState).toEqual({
          checked: false,
        });
      }
    });

    it('tocar numa opcao marca ela e so ela', async () => {
      const tela = renderWithProviders(<Onboarding />);
      await avancar(tela);
      await avancar(tela);

      await act(async () => {
        fireEvent.press(tela.getByTestId('onboarding-opcao-NAIL_SALON'));
      });
      expect(tela.getByTestId('onboarding-opcao-NAIL_SALON').props.accessibilityState).toEqual({
        checked: true,
      });
      expect(tela.getByTestId('onboarding-opcao-BARBER').props.accessibilityState).toEqual({
        checked: false,
      });
    });

    it('a escolha volta no ultimo passo e no primeiro Inicio', async () => {
      const tela = renderWithProviders(<Onboarding />);
      await avancar(tela);
      await avancar(tela);

      await act(async () => {
        fireEvent.press(tela.getByTestId('onboarding-opcao-BARBER'));
      });
      await avancar(tela);

      // O titulo e a frase falam a lingua da escolha.
      expect(tela.getByTestId('onboarding-titulo')).toHaveTextContent('Barbearias perto de você');
      expect(tela.getByTestId('onboarding-frase')).toHaveTextContent(
        'Encontre barbearias com vaga agora.'
      );

      // E o Inicio recebe o recado uma vez so.
      expect(consumirGostoDoInicio()).toBe('BARBER');
      expect(consumirGostoDoInicio()).toBe('ALL');
    });

    it('sem escolha, o ultimo passo fica generico e o Inicio recebe "tudo"', async () => {
      const tela = renderWithProviders(<Onboarding />);
      await irAoUltimo(tela);

      expect(tela.getByTestId('onboarding-titulo')).toHaveTextContent('Perto de você');
      expect(consumirGostoDoInicio()).toBe('ALL');
    });

    it('escolher e pular leva a escolha junto', async () => {
      const tela = renderWithProviders(<Onboarding />);
      await avancar(tela);
      await avancar(tela);
      await act(async () => {
        fireEvent.press(tela.getByTestId('onboarding-opcao-EYEBROW'));
      });
      await act(async () => {
        fireEvent.press(tela.getByTestId('onboarding-pular'));
      });
      await waitFor(() => expect(mockMarcarVisto).toHaveBeenCalled());
      expect(consumirGostoDoInicio()).toBe('EYEBROW');
    });
  });

  describe('a prova social do ultimo passo', () => {
    it('so aparece no ultimo passo: e o fecho, ao lado da decisao', async () => {
      mockLojas = [{ open_status: 'OPEN' }, { open_status: 'OPEN' }];
      const tela = renderWithProviders(<Onboarding />);

      expect(tela.queryByTestId('onboarding-prova')).toBeNull();
      expect(tela.queryByText(/aberto/)).toBeNull();

      await avancar(tela);
      expect(tela.queryByTestId('onboarding-prova')).toBeNull();

      await avancar(tela);
      await avancar(tela);
      expect(tela.getByTestId('onboarding-prova')).toBeTruthy();
      expect(tela.getByTestId('onboarding-prova')).toHaveTextContent(
        '2 lugares abertos agora perto de você'
      );
    });

    it('uma loja aberta: no singular', async () => {
      mockLojas = [{ open_status: 'OPEN' }, { open_status: 'OPEN', is_open: false }];
      const tela = renderWithProviders(<Onboarding />);
      await irAoUltimo(tela);
      expect(tela.getByTestId('onboarding-prova')).toHaveTextContent(
        '1 lugar aberto agora perto de você'
      );
    });

    it('sem loja aberta, a linha some', async () => {
      mockLojas = [{ open_status: 'CLOSED' }];
      const tela = renderWithProviders(<Onboarding />);
      await irAoUltimo(tela);
      expect(tela.queryByTestId('onboarding-prova')).toBeNull();
    });

    // Ja quebrou a abertura inteira: a resposta veio num objeto e a tela morreu
    // em "establishments.filter is not a function". A entrada do app nao pode
    // depender do formato de uma resposta de rede pra abrir.
    it('resposta que nao e lista nao derruba a tela', async () => {
      mockLojas = { env: 'local' };
      const tela = renderWithProviders(<Onboarding />);
      await irAoUltimo(tela);
      expect(tela.queryByTestId('onboarding-prova')).toBeNull();
      expect(tela.getByTestId('onboarding-cta')).toBeTruthy();
    });
  });
});
