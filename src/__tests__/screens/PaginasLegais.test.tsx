import { fireEvent } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { PRIVACIDADE, Privacy, TERMOS, Terms, VERSAO_DO_TEXTO } from '@screens/Terms';
import { ExcluirConta } from '@screens/ExcluirConta';

// paginas-legais (Evolucao, Degrau 1, 08/10): /privacidade, /termos e
// /excluir-conta na web — as URLs que a Play Store pede.

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();

jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack, canGoBack: () => true }),
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));

describe('páginas legais', () => {
  beforeEach(() => mockNavigate.mockClear());

  // termos-telas-no-app (CLI-2, DEC-205, André 14/11): as telas do app ficam, com o texto de suporte.vupth.com.
  it('Termos abre nos Termos de Uso, só a parte do cliente (DEC-207)', () => {
    const { getByText, queryByText } = renderWithProviders(<Terms />);
    expect(getByText('1. Aceitação')).toBeTruthy();
    expect(getByText('Para todos')).toBeTruthy();
    expect(getByText('Cliente')).toBeTruthy();
    expect(queryByText('Profissional e dono')).toBeNull();
    expect(queryByText('6. Preços e recebimento')).toBeNull();
    expect(getByText(/multa de R\$ 3,00/)).toBeTruthy();
    expect(queryByText('1. Quem somos')).toBeNull();
    expect(getByText(VERSAO_DO_TEXTO)).toBeTruthy();
    expect(queryByText(/Rascunho de 8 de outubro/)).toBeNull();
  });

  it('/privacidade abre já na Privacidade, com quem responde, o contato e a retenção', () => {
    const { getByText, queryByText } = renderWithProviders(<Privacy />);
    expect(getByText('1. Quem somos')).toBeTruthy();
    expect(getByText('4. Por quanto tempo guardamos')).toBeTruthy();
    expect(getByText(/30 dias/)).toBeTruthy();
    expect(getByText(/Os Paulo's/)).toBeTruthy();
    expect(getByText(/contato@vupth.com/)).toBeTruthy();
    expect(getByText('9. O que o estabelecimento vê')).toBeTruthy();
    expect(queryByText('10. O que coletamos')).toBeNull();
  });

  it('a aba troca para os Termos', () => {
    const { getByTestId, getByText } = renderWithProviders(<Privacy />);
    fireEvent.press(getByTestId('tab-uso'));
    expect(getByText('1. Aceitação')).toBeTruthy();
  });

  it('o texto é o mesmo do site do Suporte: nada de e-mail pessoal nem prazo antigo', () => {
    const tudo = JSON.stringify([TERMOS, PRIVACIDADE]);
    expect(tudo).not.toMatch(/gmail/);
    expect(tudo).not.toMatch(/35 dias/);
  });

  it('/excluir-conta diz como excluir nos dois apps e na web, e o que é apagado', () => {
    const { getByText, getAllByText, queryByText } = renderWithProviders(<ExcluirConta />);
    expect(getByText('No app do cliente')).toBeTruthy();
    expect(getByText('No app do profissional (VUPTH Parceiros)')).toBeTruthy();
    expect(getByText('Pela web, sem o app')).toBeTruthy();
    expect(getByText('Esqueceu a senha')).toBeTruthy();
    expect(getByText('O que é apagado')).toBeTruthy();
    // Guia de texto 4.7: o caminho escrito usa o nome do link do Perfil (no app e na web).
    expect(getAllByText(/Perfil → Dados cadastrais → Excluir conta/)).toHaveLength(2);
    expect(getByText(/Conta → Excluir,/)).toBeTruthy();
    expect(queryByText(/Deletar/)).toBeNull();
  });

  it('"Ir para o Perfil" volta ao Perfil (Entrar ou Excluir conta)', () => {
    const { getByTestId } = renderWithProviders(<ExcluirConta />);
    fireEvent.press(getByTestId('ir-para-o-perfil'));
    expect(mockNavigate).toHaveBeenCalledWith('settings', undefined, { pop: true });
  });
});
