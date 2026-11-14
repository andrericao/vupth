import { Linking } from 'react-native';
import { act, fireEvent } from '@testing-library/react-native';

import { renderWithProviders } from '../utils/renderWithProviders';
import { LinksLegais, linkLegal } from '@components/LinksLegais';

// termos-no-rodape (CLI-5, 15/10): os dois links no rodape das telas de entrada.

jest.mock('expo-secure-store');

describe('LinksLegais', () => {
  // termos-vem-do-suporte (CLI-26, 14/11): uma fonte só, o site do Suporte, em qualquer ambiente.
  it('as páginas legais moram no site do Suporte', () => {
    expect(linkLegal('termos')).toBe('https://suporte.vupth.com/termos');
    expect(linkLegal('privacidade')).toBe('https://suporte.vupth.com/privacidade');
  });

  it('mostra os dois links e cada um abre a sua página', async () => {
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const { getByText, getByTestId } = renderWithProviders(<LinksLegais />);
    expect(getByText('Termos de uso')).toBeTruthy();
    expect(getByText('Política de privacidade')).toBeTruthy();
    await act(async () => {
      fireEvent.press(getByTestId('link-termos'));
    });
    expect(abrir).toHaveBeenLastCalledWith(linkLegal('termos'));
    await act(async () => {
      fireEvent.press(getByTestId('link-privacidade'));
    });
    expect(abrir).toHaveBeenLastCalledWith(linkLegal('privacidade'));
    abrir.mockRestore();
  });

  it('sem navegador, o toque não derruba a tela', async () => {
    const abrir = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('sem navegador'));
    const { getByTestId } = renderWithProviders(<LinksLegais />);
    await act(async () => {
      fireEvent.press(getByTestId('link-termos'));
    });
    expect(abrir).toHaveBeenCalled();
    abrir.mockRestore();
  });
});
