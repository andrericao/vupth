import { act, renderHook, waitFor } from '@testing-library/react-native';

import { useLinkCopiado } from '@hooks/useLinkCopiado';
import { useFirstRunStore } from '@stores/firstRunStore';
import { lojaDoLink, linkDeAbrirNoApp } from '@domain/divulgacao';
import { lerTextoCopiado } from '@utils/copiar';

// link-ao-baixar: so a instalacao nova le o link copiado, e so link de loja abre.

const mockAbrirLoja = jest.fn();
const mockLer = jest.fn();
jest.mock('@routes/navigationRef', () => ({ abrirLoja: (...a: unknown[]) => mockAbrirLoja(...a) }));
jest.mock('@services/api', () => ({ API_ENV: 'prod' }));
jest.mock('@utils/copiar', () => ({
  ...jest.requireActual('@utils/copiar'),
  lerTextoCopiado: jest.fn(() => mockLer()),
}));

const RAIZ = 'https://app.vupth.com';

describe('useLinkCopiado', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLer.mockResolvedValue(`${RAIZ}/loja/abc?profissional=p1`);
  });

  it('instalacao nova: terminada a abertura, abre a loja do link', async () => {
    useFirstRunStore.setState({ restored: true, onboardingSeen: false });
    renderHook(() => useLinkCopiado());
    expect(lerTextoCopiado).not.toHaveBeenCalled();
    act(() => useFirstRunStore.setState({ onboardingSeen: true }));
    await waitFor(() => expect(mockAbrirLoja).toHaveBeenCalledWith('abc', 'p1'));
  });

  it('quem ja usa o app nao tem a area de transferencia lida', () => {
    useFirstRunStore.setState({ restored: true, onboardingSeen: true });
    renderHook(() => useLinkCopiado());
    expect(lerTextoCopiado).not.toHaveBeenCalled();
  });

  it('so link de loja do VUPTH vale', () => {
    expect(lojaDoLink(`${RAIZ}/loja/abc`, RAIZ)).toEqual({ establishmentId: 'abc' });
    expect(lojaDoLink('https://outro.com/loja/abc', RAIZ)).toBeNull();
    expect(lojaDoLink(`${RAIZ}/loja/../x`, RAIZ)).toBeNull();
    expect(lojaDoLink(undefined, RAIZ)).toBeNull();
    expect(linkDeAbrirNoApp('', RAIZ)).toContain('intent://app.vupth.com/#Intent');
  });

  it('sem o modulo de area de transferencia, le vazio', async () => {
    const real = jest.requireActual('@utils/copiar') as typeof import('@utils/copiar');
    expect(await real.lerTextoCopiado(null)).toBe('');
    expect(await real.lerTextoCopiado({ getStringAsync: () => Promise.reject(new Error('x')) })).toBe('');
  });
});
