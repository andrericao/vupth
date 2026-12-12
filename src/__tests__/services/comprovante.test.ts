import { escolherComprovante } from '@services/comprovante';

const picker = (granted: boolean, r: unknown) => ({
  requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ granted }),
  launchImageLibraryAsync: jest.fn().mockResolvedValue(r),
});

describe('escolherComprovante (DEC-304)', () => {
  it('a foto escolhida sai reduzida', async () => {
    const reduzir = jest.fn().mockResolvedValue('file:///menor.jpg');
    const uri = await escolherComprovante({ picker: picker(true, { canceled: false, assets: [{ uri: 'file:///a.png' }] }) as never, reduzir });
    expect(reduzir).toHaveBeenCalledWith('file:///a.png');
    expect(uri).toBe('file:///menor.jpg');
  });

  it('desistiu: null', async () => {
    expect(await escolherComprovante({ picker: picker(true, { canceled: true }) as never })).toBeNull();
  });

  it('sem permissão: a frase pede a galeria', async () => {
    await expect(escolherComprovante({ picker: picker(false, {}) as never })).rejects.toThrow('Permita o acesso à galeria');
  });
});
