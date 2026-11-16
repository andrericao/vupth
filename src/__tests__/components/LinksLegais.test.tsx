import { act, fireEvent } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { LinksLegais } from '@components/LinksLegais';

// termos-no-rodape (CLI-5, 15/10): os dois links no rodape das telas de entrada e do Perfil.
// termos-telas-no-app (CLI-2, DEC-205, 14/11): cada link abre a tela do app, na aba certa, e o voltar fecha.

jest.mock('expo-secure-store');
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true }),
}));

describe('LinksLegais', () => {
  it('mostra os dois links, sem a tela aberta', () => {
    const { getByText, queryByTestId } = renderWithProviders(<LinksLegais />);
    expect(getByText('Termos de uso')).toBeTruthy();
    expect(getByText('Política de privacidade')).toBeTruthy();
    expect(queryByTestId('termos-no-app')).toBeNull();
  });

  it('Termos de uso abre a tela do app nos Termos', async () => {
    const { getByTestId, getByText, queryByText } = renderWithProviders(<LinksLegais />);
    await act(async () => {
      fireEvent.press(getByTestId('link-termos'));
    });
    expect(getByTestId('termos-no-app')).toBeTruthy();
    expect(getByText('1. Aceitação')).toBeTruthy();
    expect(queryByText('1. Quem somos')).toBeNull();
  });

  it('Política de privacidade abre na Privacidade, e o voltar fecha', async () => {
    const { getByTestId, getByText, queryByTestId } = renderWithProviders(<LinksLegais />);
    await act(async () => {
      fireEvent.press(getByTestId('link-privacidade'));
    });
    expect(getByText('1. Quem somos')).toBeTruthy();
    await act(async () => {
      fireEvent.press(getByTestId('back-button'));
    });
    expect(queryByTestId('termos-no-app')).toBeNull();
  });
});
