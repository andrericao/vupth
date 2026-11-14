import { Linking } from 'react-native';
import { act, fireEvent, waitFor } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { irParaOSuporte, Privacy, Terms } from '@screens/Terms';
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

  // termos-vem-do-suporte (CLI-26, André 14/11): o texto mora no site do Suporte; /termos e /privacidade
  // (web antigo, Play Store) so abrem o Suporte e voltam.
  it('/termos abre o site do Suporte e volta', async () => {
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const { getByText, queryByText } = renderWithProviders(<Terms />);
    expect(getByText(/Termos de uso fica no site do Suporte/)).toBeTruthy();
    await waitFor(() => expect(abrir).toHaveBeenCalledWith('https://suporte.vupth.com/termos'));
    await waitFor(() => expect(mockGoBack).toHaveBeenCalled());
    expect(queryByText('1. Aceitação')).toBeNull();
    abrir.mockRestore();
  });

  it('/privacidade abre a Privacidade no Suporte, e o botão abre de novo', async () => {
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const { getByTestId } = renderWithProviders(<Privacy />);
    await waitFor(() => expect(abrir).toHaveBeenCalledWith('https://suporte.vupth.com/privacidade'));
    await act(async () => {
      fireEvent.press(getByTestId('abrir-pagina-legal'));
    });
    expect(abrir).toHaveBeenCalledTimes(2);
    abrir.mockRestore();
  });

  it('na web, redireciona a página para o Suporte (sem abrir outra aba)', async () => {
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const trocar = jest.fn();
    const voltar = jest.fn();
    await irParaOSuporte('privacidade', voltar, 'web', trocar);
    expect(trocar).toHaveBeenCalledWith('https://suporte.vupth.com/privacidade');
    expect(abrir).not.toHaveBeenCalled();
    expect(voltar).not.toHaveBeenCalled();
    abrir.mockRestore();
  });

  it('no app, abre o navegador e volta', async () => {
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const trocar = jest.fn();
    const voltar = jest.fn();
    await irParaOSuporte('termos', voltar, 'android', trocar);
    expect(abrir).toHaveBeenCalledWith('https://suporte.vupth.com/termos');
    expect(voltar).toHaveBeenCalled();
    expect(trocar).not.toHaveBeenCalled();
    abrir.mockRestore();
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
