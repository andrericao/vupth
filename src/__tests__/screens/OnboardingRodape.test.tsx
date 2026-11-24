import { Platform, StatusBar, StyleSheet } from 'react-native';
import { act, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderWithProviders } from '../utils/renderWithProviders';
import { Onboarding, bordasDaEntrada, PISO_BARRA_DE_NAVEGACAO } from '@screens/Onboarding';

// O Onboarding fica fora do navegador: ninguem reserva a barra de navegacao do
// celular. Sem a inset de baixo, o botao principal nascia atras dela e nao dava
// para tocar (Andre, 05/10, no aparelho). O rodape tambem fica FIXO, fora da
// rolagem (entrar-atras-da-barra, 09/10): dentro dela ele descia ate a barra.

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
// O cabecalho da tela de Termos (aberta pelo rodape) pede a navegacao.
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true }),
}));
jest.mock('expo-updates', () => ({ runtimeVersion: '1.0.3', createdAt: new Date(2026, 9, 3, 12, 0) }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: { commit: 'C65338E7F00D' } } } }));
const mockGoToLogin = jest.fn();
let mockLojas: { open_status: string; is_open?: boolean }[] | undefined = [];
jest.mock('@routes/navigationRef', () => ({ goToLoginAfterOnboarding: () => mockGoToLogin() }));
jest.mock('@hooks/useEstablishments', () => ({ useEstablishments: () => ({ data: mockLojas }) }));
const mockMarcarVisto = jest.fn().mockResolvedValue(undefined);
jest.mock('@stores/firstRunStore', () => ({
  useFirstRunStore: (sel: (s: { markOnboardingSeen: () => Promise<void> }) => unknown) =>
    sel({ markOnboardingSeen: mockMarcarVisto }),
}));

/** Vai do primeiro ao ultimo passo, onde ficam os dois botoes. */
async function irAoUltimoPasso() {
  const tela = renderWithProviders(<Onboarding />);
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      fireEvent.press(tela.getByTestId('onboarding-cta'));
    });
  }
  return tela;
}

describe('Onboarding — o rodapé acima da barra do sistema', () => {
  it('o bloco do botão principal soma a inset de baixo (34) ao respiro de 32', () => {
    const { getByTestId } = renderWithProviders(<Onboarding />);
    const estilo = StyleSheet.flatten(getByTestId('onboarding-rodape').props.style);
    expect(estilo.paddingBottom).toBe(34 + 32);
    expect(getByTestId('onboarding-cta')).toBeTruthy();
  });

  it('o rodapé fica fixo, fora da rolagem (entrar-atras-da-barra, 09/10)', () => {
    const { getByTestId } = renderWithProviders(<Onboarding />);
    const rolagem = getByTestId('onboarding-rolagem');
    expect(within(rolagem).queryByTestId('onboarding-rodape')).toBeNull();
    expect(within(rolagem).queryByTestId('onboarding-cta')).toBeNull();
    expect(getByTestId('onboarding-rodape')).toBeTruthy();
  });

  it('o progresso e a saida ficam fora da rolagem: a vista do tempo todo', () => {
    const { getByTestId } = renderWithProviders(<Onboarding />);
    const rolagem = getByTestId('onboarding-rolagem');
    expect(within(rolagem).queryByTestId('onboarding-progresso')).toBeNull();
    expect(within(rolagem).queryByTestId('onboarding-pular')).toBeNull();
  });

  describe('o par de botões do último passo', () => {
    it('"Ver filas perto de mim" e "Entrar" são o mesmo par de pílulas do Partner (design-entrada, 17/10)', async () => {
      const tela = await irAoUltimoPasso();
      const { getByTestId, queryByText } = tela;
      expect(within(getByTestId('onboarding-cta')).getByText('Ver filas perto de mim')).toBeTruthy();
      expect(within(getByTestId('onboarding-login')).getByText('Entrar')).toBeTruthy();
      expect(getByTestId('onboarding-login').props.accessibilityRole).not.toBe('link');
      expect(queryByText('Ver filas')).toBeNull();
      expect(queryByText('Já tem conta?')).toBeNull();
    });

    it('os dois botões têm a mesma altura mínima (54) e o mesmo raio de pílula', async () => {
      const tela = await irAoUltimoPasso();
      const { getByTestId } = tela;
      const [a, b] = ['onboarding-cta', 'onboarding-login'].map((id) =>
        StyleSheet.flatten(getByTestId(id).props.style)
      );
      expect(a.minHeight).toBe(54);
      expect(b.minHeight).toBe(54);
      expect(a.borderRadius).toBe(b.borderRadius);
      expect(a.width).toBe(b.width);
    });

    it('o "Entrar" não é a pílula verde: fundo surface, sem contorno', async () => {
      const tela = await irAoUltimoPasso();
      const { getByTestId } = tela;
      const primario = StyleSheet.flatten(getByTestId('onboarding-cta').props.style);
      const secundario = StyleSheet.flatten(getByTestId('onboarding-login').props.style);
      expect(secundario.backgroundColor).toBe('#F3F5F1');
      expect(secundario.backgroundColor).not.toBe(primario.backgroundColor);
      expect(secundario.borderWidth ?? 0).toBe(0);
    });
  });

  describe('Termos e Privacidade', () => {
    it('ficam no rodapé fixo, fora da rolagem, e abrem a tela do app', async () => {
      const { getByTestId, getByText } = renderWithProviders(<Onboarding />);
      const rodape = within(getByTestId('onboarding-rodape'));
      expect(rodape.getByTestId('link-termos')).toBeTruthy();
      expect(rodape.getByTestId('link-privacidade')).toBeTruthy();
      expect(within(getByTestId('onboarding-rolagem')).queryByTestId('links-legais')).toBeNull();

      // termos-telas-no-app (CLI-2, DEC-205): na entrada tambem, a tela do app (sem sair para o navegador).
      fireEvent.press(getByTestId('link-termos'));
      await waitFor(() => expect(getByText('1. Aceitação')).toBeTruthy());
    });

    it('tem um só acesso na entrada (a linha do rodapé), que abre a tela com as abas (DEC-213)', async () => {
      const { getByTestId, getByText, queryByTestId } = renderWithProviders(<Onboarding />);
      expect(queryByTestId('botao-termos')).toBeNull();
      fireEvent.press(getByTestId('link-termos'));
      await waitFor(() => expect(getByText('1. Aceitação')).toBeTruthy());
      expect(getByTestId('tab-privacidade')).toBeTruthy();
    });

    it('não somem quando o passo muda: o rodapé é o mesmo nos três', async () => {
      const tela = await irAoUltimoPasso();
      const { getByTestId } = tela;
      const rodape = within(getByTestId('onboarding-rodape'));
      expect(rodape.getByTestId('link-termos')).toBeTruthy();
      expect(rodape.getByTestId('link-privacidade')).toBeTruthy();
      expect(rodape.getByTestId('versao-entrada')).toBeTruthy();
    });
  });

  describe('bordasDaEntrada — insets zeradas na primeira abertura (bateria 09/10 23:42)', () => {
    const original = Platform.OS;
    afterEach(() => { Platform.OS = original; });

    it('no Android, inset zerada ganha o piso: barra de status e barra de navegação', () => {
      Platform.OS = 'android';
      (StatusBar as { currentHeight?: number }).currentHeight = 24;
      expect(bordasDaEntrada({ top: 0, bottom: 0 })).toEqual({ top: 24, bottom: PISO_BARRA_DE_NAVEGACAO });
    });

    it('no Android, inset maior que o piso vale ela mesma', () => {
      Platform.OS = 'android';
      (StatusBar as { currentHeight?: number }).currentHeight = undefined;
      expect(bordasDaEntrada({ top: 40, bottom: 60 })).toEqual({ top: 40, bottom: 60 });
      expect(bordasDaEntrada({ top: 0, bottom: 0 }).top).toBe(0);
    });

    it('fora do Android, as insets passam como vieram', () => {
      Platform.OS = 'ios';
      expect(bordasDaEntrada({ top: 0, bottom: 0 })).toEqual({ top: 0, bottom: 0 });
    });
  });
});
