import { Platform } from 'react-native';

import {
  enviarFoto,
  escolherFoto,
  mensagemDoErroDaFoto,
  recorteDoCentro,
  removerFoto,
  ROTA_DO_PERFIL,
  trocarFotoDePerfil,
} from '@services/fotoDePerfil';
import { api } from '@services/api';

// foto-de-perfil (CLI-2, André 15/11): a lógica da foto do cliente, igual à do Partner.
jest.mock('@services/api', () => ({ api: { put: jest.fn(), delete: jest.fn() } }));

const picker = (extra: Record<string, unknown> = {}) =>
  ({
    requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
    requestCameraPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
    launchImageLibraryAsync: jest.fn().mockResolvedValue({ canceled: false, assets: [{ uri: 'file://a.jpg', width: 400, height: 200 }] }),
    launchCameraAsync: jest.fn().mockResolvedValue({ canceled: false, assets: [{ uri: 'file://c.jpg' }] }),
    ...extra,
  }) as never;

describe('fotoDePerfil — mensagens do erro', () => {
  it('503, 404/405, foto inválida e o resto', () => {
    expect(mensagemDoErroDaFoto({ response: { status: 503 } })).toMatch(/indisponível/);
    expect(mensagemDoErroDaFoto({ response: { status: 404 } })).toMatch(/ainda não pode/);
    expect(mensagemDoErroDaFoto({ response: { data: { code: 'INVALID_PROFILE_PHOTO' } } })).toMatch(/JPG, PNG ou WebP de até 2 MB/);
    expect(mensagemDoErroDaFoto({})).toMatch(/Não foi possível salvar a foto/);
  });
});

describe('fotoDePerfil — recorte e escolha', () => {
  it('recorteDoCentro: o quadrado do meio; sem tamanho, nada', () => {
    expect(recorteDoCentro({ uri: 'x', width: 400, height: 200 })).toEqual({ originX: 100, originY: 0, width: 200, height: 200 });
    expect(recorteDoCentro({ uri: 'x' })).toBeUndefined();
  });

  it('escolhe da galeria, enquadra e reduz', async () => {
    const reduzir = jest.fn().mockResolvedValue({ uri: 'file://reduzida.jpg' });
    const r = await escolherFoto({ picker: picker(), reduzir });
    expect(r).toEqual({ uri: 'file://reduzida.jpg' });
    expect(reduzir).toHaveBeenCalledWith('file://a.jpg', { originX: 100, originY: 0, width: 200, height: 200 });
  });

  it('câmera: pede a permissão da câmera; negada, avisa; cancelar devolve null', async () => {
    const negada = picker({ requestCameraPermissionsAsync: jest.fn().mockResolvedValue({ granted: false }) });
    await expect(escolherFoto({ origem: 'camera', picker: negada })).rejects.toThrow(/câmera/);
    const galeriaNegada = picker({ requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ granted: false }) });
    await expect(escolherFoto({ picker: galeriaNegada })).rejects.toThrow(/galeria/);
    const cancelada = picker({ launchImageLibraryAsync: jest.fn().mockResolvedValue({ canceled: true }) });
    expect(await escolherFoto({ picker: cancelada })).toBeNull();
  });

  it('o "Ajuste a foto" cancelado devolve null; usado, o recorte dele vai à redução', async () => {
    const reduzir = jest.fn().mockResolvedValue({ uri: 'r' });
    expect(await escolherFoto({ picker: picker(), reduzir, enquadrar: async () => null })).toBeNull();
    const recorte = { originX: 1, originY: 2, width: 3, height: 3 };
    await escolherFoto({ picker: picker(), reduzir, enquadrar: async () => ({ recorte }) });
    expect(reduzir).toHaveBeenCalledWith('file://a.jpg', recorte);
  });
});

describe('fotoDePerfil — enviar e remover', () => {
  beforeEach(() => jest.clearAllMocks());

  it('PUT multipart em /profile/me/photo e devolve a URL nova', async () => {
    (api.put as jest.Mock).mockResolvedValue({ data: { profile_image_url: 'https://r2/foto.jpg' } });
    expect(await enviarFoto('file://r.jpg', { plataforma: 'android' as typeof Platform.OS })).toBe('https://r2/foto.jpg');
    expect((api.put as jest.Mock).mock.calls[0][0]).toBe(ROTA_DO_PERFIL);
    expect((api.put as jest.Mock).mock.calls[0][2]).toEqual({ headers: { 'Content-Type': 'multipart/form-data' } });
  });

  it('remover: DELETE na rota', async () => {
    await removerFoto();
    expect(api.delete).toHaveBeenCalledWith('/profile/me/photo');
  });
});

describe('fotoDePerfil — trocarFotoDePerfil', () => {
  const deps = (extra: Record<string, unknown> = {}) => ({
    perguntar: jest.fn().mockResolvedValue('galeria'),
    escolher: jest.fn().mockResolvedValue({ uri: 'file://r.jpg' }),
    enviar: jest.fn().mockResolvedValue('https://r2/nova.jpg'),
    remover: jest.fn().mockResolvedValue(undefined),
    aoMudar: jest.fn(),
    avisar: jest.fn().mockResolvedValue(undefined),
    ...extra,
  });

  it('escolhe, sobe e avisa a tela da URL nova', async () => {
    const d = deps();
    await trocarFotoDePerfil(false, d as never);
    expect(d.aoMudar).toHaveBeenCalledWith('https://r2/nova.jpg');
  });

  it('remover: apaga e a tela fica sem foto; desistir não faz nada', async () => {
    const d = deps({ perguntar: jest.fn().mockResolvedValue('remover') });
    await trocarFotoDePerfil(true, d as never);
    expect(d.remover).toHaveBeenCalled();
    expect(d.aoMudar).toHaveBeenCalledWith(null);
    const nada = deps({ perguntar: jest.fn().mockResolvedValue(null) });
    await trocarFotoDePerfil(true, nada as never);
    expect(nada.aoMudar).not.toHaveBeenCalled();
  });

  it('o erro vira UMA frase: do servidor, de rede ou o nosso', async () => {
    const servidor = deps({ enviar: jest.fn().mockRejectedValue({ response: { status: 503 } }) });
    await trocarFotoDePerfil(false, servidor as never);
    expect(servidor.avisar).toHaveBeenCalledWith(expect.stringMatching(/indisponível/));
    const nosso = deps({ escolher: jest.fn().mockRejectedValue(new Error('Permita o acesso à galeria para escolher a foto.')) });
    await trocarFotoDePerfil(false, nosso as never);
    expect(nosso.avisar).toHaveBeenCalledWith('Permita o acesso à galeria para escolher a foto.');
    const sem = deps({ escolher: jest.fn().mockRejectedValue({}) });
    await trocarFotoDePerfil(false, sem as never);
    expect(sem.avisar).toHaveBeenCalledWith(expect.stringMatching(/preparar a foto/));
  });
});
